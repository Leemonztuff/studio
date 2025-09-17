# Auditoría de Flujos de Negocio en PymeWise

Este documento describe los flujos de trabajo principales implementados en la aplicación, detallando cómo se interconectan los diferentes módulos y cómo afectan al inventario y la tesorería.

---

## 1. Flujo de Ventas y Cobranza

Este es el flujo más completo y central de la aplicación. Representa el ciclo de vida completo de una venta, desde el pedido inicial hasta la cobranza final.

```mermaid
graph TD
    A[Nota de Pedido] -->|Genera Anticipo| B(Factura Proforma)
    A -->|Genera Envío| C(Remito de Entrega)
    B -->|Se marca como Pagada| D{Pago Registrado}
    C -->|Genera Factura| E(Factura de Venta)
    D -->|Genera Comprobante| F(Recibo de Cobranza)
    E -->|Cliente Paga| G(Imputación de Pago)
    G --> F
```

### Paso a Paso del Flujo:

1.  **Creación de la Nota de Pedido (`Order`):**
    -   **Origen:** Se crea manualmente desde el módulo "Notas de Pedido" o es enviada por un cliente desde su portal público.
    -   **Efecto:** Es un documento borrador. **No afecta** al stock ni a la tesorería. Simplemente registra la intención de compra.
    -   **Estado Inicial:** `pending`.

2.  **Generación de Factura Proforma (`Proforma`):**
    -   **Origen:** Se genera desde una `Order` pendiente. Se puede crear por un porcentaje del total (ej. 50% de anticipo) o por un monto fijo.
    -   **Efecto:** Documento para solicitar un pago. **No afecta** al stock ni a la tesorería.
    -   **Estado Inicial:** `pending`.

3.  **Generación del Remito de Entrega (`DeliveryNote`):**
    -   **Origen:** Se genera desde una `Order` pendiente, seleccionando un almacén de origen.
    -   **Efecto en Stock:** Al generarse, los productos listados en el remito **se descuentan** del stock del almacén seleccionado.
    -   **Efecto en la Orden:** La `Order` original cambia su estado a `completed` y queda vinculada al remito.
    -   **Estado Inicial del Remito:** `pending`.

4.  **Generación de la Factura de Venta (`Invoice`):**
    -   **Origen:** Puede crearse de dos formas:
        1.  Manualmente desde el módulo "Facturas".
        2.  Generada a partir de un `DeliveryNote`.
    -   **Efecto en Cta. Cte.:** Al crearse con estado `pending`, el monto total de la factura **se resta** del `balance` del cliente (aumenta su deuda).
    -   **Estado Inicial:** `pending`.

5.  **Registro de un Pago (Creación de `Receipt`):**
    -   **Origen:** Se crea desde el módulo "Recibos" a través de un formulario específico.
    -   **Lógica Clave:** En el formulario, se selecciona un cliente y el sistema muestra todas sus `Invoices` con saldo pendiente. El usuario "imputa" el monto del pago a una o varias de esas facturas.
    -   **Efectos (Transacción Atómica):**
        1.  **Facturas:** Se actualiza el `totalPaid` y `pendingAmount` de cada factura imputada. Su estado cambia a `partially_paid` o `paid`.
        2.  **Cta. Cte. Cliente:** El `balance` del cliente **se incrementa** con el monto total del recibo (su deuda disminuye).
        3.  **Tesorería:** El `currentBalance` de la `TreasuryAccount` seleccionada (caja/banco) **se incrementa**.
        4.  **Flujo de Caja:** Se crea un `CashFlowEntry` de tipo `income` registrando el ingreso.

---

## 2. Flujo de Compras y Pagos

Este flujo gestiona la adquisición de productos o insumos a proveedores.

1.  **Creación de la Compra (`Purchase`):**
    -   **Origen:** Se crea manualmente desde el módulo "Compras".
    -   **Lógica Clave:** Se selecciona un proveedor, un almacén de destino y la cuenta de tesorería desde la que se paga.
    -   **Efectos (Transacción Atómica):**
        1.  **Stock:** Si la compra se crea con estado `received`, el stock de los ítems comprados **se incrementa** en el almacén de destino seleccionado.
        2.  **Tesorería:** El `currentBalance` de la `TreasuryAccount` seleccionada **se decrementa** con el total de la compra.
        3.  **Flujo de Caja:** Se crea un `CashFlowEntry` de tipo `expense` registrando el egreso.

---

## 3. Flujo de Producción

Este flujo gestiona la transformación de materias primas en productos terminados.

1.  **Creación de la Orden de Trabajo (`WorkOrder`):**
    -   **Origen:** Se crea desde los módulos "Órdenes de Trabajo" o "Seguimiento de Producción".
    -   **Lógica Clave:** Se define qué materiales de origen (insumos/productos) se consumirán de un `sourceWarehouseId` y qué producto final se creará en un `destinationWarehouseId`.
    -   **Efecto Inicial:** Al crearse, se genera un `ProductionBatch` (Lote de Producción) asociado, visible en el pipeline de seguimiento.

2.  **Transición de Estados de la OT:**
    -   **De `pending` a `in_process`:**
        -   **Efecto en Stock:** Los `sourceMaterials` (materiales de origen) **se descuentan** del stock del almacén de origen.
    -   **De `in_process` a `completed`:**
        -   **Efecto en Stock:** El `resultingProduct` (producto resultante) **se suma** al stock del almacén de destino.

---

## Conclusión y Puntos de Mejora

-   **Fortalezas:** Los flujos son transaccionales y garantizan la consistencia de los datos entre inventario, cuentas corrientes y tesorería. La separación de documentos (Pedido, Remito, Factura, Recibo) replica las mejores prácticas de los sistemas de gestión.
-   **Oportunidad Identificada:** Actualmente, solo se puede generar una factura desde un único remito. Un próximo paso lógico y de gran valor sería implementar un flujo que permita **seleccionar múltiples remitos de un mismo cliente para consolidarlos en una única factura**. Esto es muy común en operaciones B2B.
-   **Oportunidad Identificada 2:** El flujo de "Pedido -> Remito" es completo, pero no existe un flujo directo "Pedido -> Factura", que sería útil para ventas de servicios o productos digitales que no requieren un envío físico.
