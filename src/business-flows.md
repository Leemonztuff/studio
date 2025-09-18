# Auditoría de Flujos de Negocio en PymeWise

Este documento describe los flujos de trabajo principales implementados en la aplicación, detallando cómo se interconectan los diferentes módulos y cómo afectan al inventario y la tesorería. La lógica de negocio crítica reside en la **capa de servicios** (`src/services`) para garantizar la consistencia y atomicidad de las operaciones.

---

## 1. Flujo de Ventas y Cobranza

Este es el flujo más completo y central de la aplicación. Representa el ciclo de vida completo de una venta, desde el pedido inicial hasta la cobranza final. El sistema soporta tanto ventas de productos físicos (con envío) como ventas de servicios (facturación directa).

```mermaid
graph TD
    subgraph "Ciclo de Pedido"
        A[Nota de Pedido]
    end

    subgraph "Opción 1: Envío Físico"
        A -->|Generar Remito| B(Remito de Entrega)
        B -->|Actualizar Estado 'En Tránsito'| C[Servicio de Inventario: Despacha Stock]
        B -->|Generar Factura| D(Factura de Venta)
    end

    subgraph "Opción 2: Facturación Directa"
        A -->|"Servicio de Facturación: Facturar Directamente"| D
    end
    
    subgraph "Opcional: Cobro Anticipado"
        A -->|Generar Proforma de Anticipo| E(Factura Proforma)
    end
    
    subgraph "Ciclo de Cobranza"
       D -->|"Servicio de Recibos: Registrar Cobro"| F(Recibo de Cobranza)
       E -->|"Servicio de Recibos: Registrar Cobro"| F
       F -->|Genera Entrada de Caja| G[Tesorería: Ingreso]
       F -->|Actualiza Saldo Cliente| H[Cta. Cte. Cliente]
       F -->|Actualiza Estado Factura| D
    end
```

### Paso a Paso del Flujo:

1.  **Creación de la Nota de Pedido (`Order`):**
    -   **Origen:** Se crea manualmente o desde el portal de clientes.
    -   **Lógica (`useOrders` -> `inventoryService.commitStock`):** Al crearse, se invoca al servicio de inventario para **comprometer** el stock. Las unidades se reservan del `physical` y se suman al `committed` en un almacén que pueda satisfacer el pedido.
    -   **Estado Inicial:** `pending`.

2.  **Opción A: Generación del Remito de Entrega (`DeliveryNote`):**
    -   **Origen:** Se genera desde una `Order` pendiente, seleccionando un almacén de origen.
    -   **Lógica (`useDeliveryNotes` -> `inventoryService.dispatchStock`):** Al pasar el remito a estado `in_transit`, se invoca al servicio de inventario para **despachar** el stock. Este servicio:
        -   Resta las unidades del `committed`.
        -   Resta las unidades del `physical`.
        -   **Productos Compuestos:** Si un producto tiene receta (`composition`), el servicio descuenta el stock de sus **insumos componentes**.
    -   **Efecto en la Orden:** La `Order` original cambia su estado a `completed`.

3.  **Opción B: Facturación Directa (`Invoice` desde `Order`):**
    -   **Origen:** Se genera desde una `Order` pendiente a través de `invoiceService.createInvoiceFromOrder`.
    -   **Lógica:**
        -   Se crea la `Invoice` con estado `pending`.
        -   Se actualiza la `Order` a estado `completed`.
        -   Se actualiza el `balance` del cliente, generando la deuda.
        -   **Importante:** Este flujo **no afecta el stock**. Se asume que es para servicios o que el control de stock no es necesario.

4.  **Generación de la Factura de Venta (`Invoice` desde `DeliveryNote`):**
    -   **Origen:** Se genera desde un `DeliveryNote` a través de `invoiceService.createInvoiceFromDeliveryNote`.
    -   **Efecto en Stock:** **Ninguno**. La factura es un documento puramente financiero. El stock ya fue despachado por el remito.
    -   **Efecto en Cta. Cte.:** Al crearse, el monto total de la factura **se resta** del `balance` del cliente (aumenta su deuda).

5.  **Registro de un Pago (Creación de `Receipt`):**
    -   **Origen:** Se crea desde el módulo "Recibos" a través de `receipt-service.ts`.
    -   **Lógica Transaccional Clave:** El servicio realiza todas estas operaciones de forma atómica:
        1.  **Facturas:** Actualiza `totalPaid` y `pendingAmount` de cada factura imputada. El estado cambia a `partially_paid` o `paid`.
        2.  **Cta. Cte. Cliente:** El `balance` del cliente **se incrementa** (reduce su deuda) con el monto total del recibo.
        3.  **Tesorería:** Se crea un `CashFlowEntry` de tipo `income` y se incrementa el `currentBalance` de la `TreasuryAccount` seleccionada.

---

## 2. Flujo de Facturación Electrónica (AFIP)

Este flujo se activa después de que una factura de venta ha sido creada y permite obtener la autorización legal de AFIP.

```mermaid
graph TD
    A[Factura de Venta Creada] -->|Usuario hace clic en "Autorizar con AFIP"| B{Invoca a `authorizeAfipInvoice`}
    B --> C[Flujo Genkit: `createAfipInvoiceFlow`]
    C -->|Construye el payload para la API| D{API Externa de AFIP}
    D -->|Retorna CAE y Nro. Factura| C
    C -->|Actualiza Factura en Firestore| E[Factura Autorizada]
```

1.  **Origen:** Un usuario con permisos hace clic en "Autorizar con AFIP" sobre una `Invoice` con estado `pending`.
2.  **Hook (`useInvoices`):** La función `authorizeAfipInvoice` invoca al flujo de Genkit `createAfipInvoice`.
3.  **Flujo Genkit (`createAfipInvoiceFlow`):**
    -   Lee los datos de la factura y del cliente desde Firestore.
    -   "Traduce" los datos al formato requerido por la API de AFIP.
    -   Realiza una llamada `fetch` a la API de facturación de `afip.andytool.com`.
4.  **Respuesta y Actualización:**
    -   Si la API responde con éxito, el flujo recibe un `CAE` (Código de Autorización Electrónico) y un número de factura oficial.
    -   El flujo actualiza el documento de la `Invoice` en Firestore, guardando el `cae`, `caeDueDate` y `afipNumber`, y cambiando su `status` a `authorized`.

---

## 3. Flujo de Producción (`WorkOrder`)

1.  **Creación de la Orden de Trabajo (`work-order-service.createWorkOrder`):**
    -   **Efecto Inicial:** Se crea la `WorkOrder` y un `ProductionBatch` asociado para el pipeline visual. No hay afectación de stock en este punto.
2.  **Cambio de Estado (`work-order-service.changeWorkOrderStatus`):**
    -   **De `pending` a `in_process`:** Llama a `inventoryService.dispatchStock` para descontar los `sourceMaterials` del almacén de origen.
    -   **De `in_process` a `completed`:** Llama a `inventoryService.receiveStock` para sumar el `resultingProduct` al stock del almacén de destino.
    -   **Cancelación:** Si una orden `in_process` se anula, llama a `inventoryService.receiveStock` para revertir el consumo de `sourceMaterials`.

---

## 4. Flujo de Compras (`Purchase`)

1.  **Creación de una Compra (`purchase-service.createPurchase`):**
    -   **Lógica Transaccional:** El servicio realiza las siguientes operaciones de forma atómica:
        1.  Crea el documento `Purchase`.
        2.  Crea un `CashFlowEntry` de tipo `expense`.
        3.  Decrementa el `currentBalance` de la `TreasuryAccount` de origen.
        4.  **Si el estado es `received`**: Llama a `inventoryService.receiveStock` para incrementar el stock de los ítems comprados en el almacén de destino.

---

## Conclusión

La arquitectura actual, basada en una capa de servicios, garantiza una alta cohesión y consistencia de los datos. Cada flujo de negocio principal está encapsulado en su propio servicio, lo que simplifica la lógica en la capa de la UI y hace que el sistema sea más robusto y mantenible.
