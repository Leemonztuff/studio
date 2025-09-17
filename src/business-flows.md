# Auditoría de Flujos de Negocio en PymeWise

Este documento describe los flujos de trabajo principales implementados en la aplicación, detallando cómo se interconectan los diferentes módulos y cómo afectan al inventario y la tesorería.

---

## 1. Flujo de Ventas y Cobranza

Este es el flujo más completo y central de la aplicación. Representa el ciclo de vida completo de una venta, desde el pedido inicial hasta la cobranza final. El sistema soporta tanto ventas de productos físicos (con envío) como ventas de servicios (facturación directa).

```mermaid
graph TD
    subgraph "Opción 1: Venta de Producto Físico"
        A[Nota de Pedido] -->|Genera Envío| C(Remito de Entrega)
        C -->|Se marca "En Tránsito"| D[Descuento de Stock]
        C -->|Genera Factura| E(Factura de Venta)
    end

    subgraph "Opción 2: Venta de Servicio/Digital"
        A -->|Facturar Directamente| E
    end
    
    subgraph "Opcional: Cobro Anticipado"
        A -->|Genera Anticipo| B(Factura Proforma)
    end
    
    subgraph "Ciclo de Cobranza"
       E -->|Cliente Paga| G(Imputación de Pago)
       B -->|Cliente Paga| G
       G -->|Genera Comprobante| F(Recibo de Cobranza)
    end
```

### Paso a Paso del Flujo:

1.  **Creación de la Nota de Pedido (`Order`):**
    -   **Origen:** Se crea manualmente desde el módulo "Notas de Pedido" o es enviada por un cliente desde su portal público.
    -   **Efecto en Stock:** Al crearse, el sistema **compromete** el stock. Las unidades se reservan del inventario disponible pero **no se descuentan** del stock físico. El estado del producto pasa a tener `stock.committed`.
    -   **Efecto en Tesorería:** Ninguno.
    -   **Estado Inicial:** `pending`.

2.  **Opción A: Generación del Remito de Entrega (`DeliveryNote`):**
    -   **Uso:** Para productos físicos que requieren envío.
    -   **Origen:** Se genera desde una `Order` pendiente.
    -   **Lógica de Stock (al pasar a `in_transit`):** Este es el **único** punto donde el stock físico se descuenta.
        -   Se libera el stock comprometido (se resta de `committed`).
        -   Se descuenta el stock físico (se resta de `physical`).
        -   **Productos Compuestos:** Si un producto tiene una `composition` (receta), el sistema descuenta el stock de sus **componentes/insumos**, no del producto final.
    -   **Efecto en la Orden:** La `Order` original cambia su estado a `completed`.

3.  **Opción B: Facturación Directa (`Invoice` desde `Order`):**
    -   **Uso:** Ideal para servicios, productos digitales o ventas donde no se necesita remito.
    -   **Origen:** Se genera desde una `Order` pendiente usando la acción "Facturar Directamente".
    -   **Lógica de Stock:** El stock comprometido en la `Order` debe ser liberado, ya que no habrá un remito que lo haga. (Nota: Este es un punto a verificar y reforzar en el código).
    -   **Efecto en la Orden:** La `Order` original cambia su estado a `completed`.
    -   **Efecto en Cta. Cte.:** Genera la deuda en la cuenta corriente del cliente.

4.  **Generación de la Factura de Venta (`Invoice`):**
    -   **Origen:** Puede crearse manualmente, a partir de un `DeliveryNote` o directamente desde una `Order`.
    -   **Efecto en Stock:** **Ninguno**. La factura es un documento puramente financiero y no afecta el inventario.
    -   **Efecto en Cta. Cte.:** Al crearse, el monto total de la factura **se resta** del `balance` del cliente (aumenta su deuda).

5.  **Registro de un Pago (Creación de `Receipt`):**
    -   **Origen:** Se crea desde el módulo "Recibos".
    -   **Lógica Clave:** Se imputa el pago a una o varias `Invoices` pendientes.
    -   **Efectos Transaccionales:**
        1.  **Facturas:** Se actualiza el `totalPaid` y `pendingAmount` de cada factura imputada.
        2.  **Cta. Cte. Cliente:** El `balance` del cliente **se incrementa** con el monto total del recibo.
        3.  **Tesorería:** Se registra el ingreso en la `TreasuryAccount` seleccionada y se crea un `CashFlowEntry`.

---

## 2. Flujo de Producción

1.  **Creación de la Orden de Trabajo (`WorkOrder`):**
    -   **Efecto Inicial:** Al crearse, se genera un `ProductionBatch` (Lote de Producción) asociado para su seguimiento visual en el pipeline de producción. No hay afectación de stock en este punto.
2.  **Transición de Estados de la OT:**
    -   **De `pending` a `in_process`:** Los `sourceMaterials` (materiales de origen) **se descuentan** del stock físico del almacén de origen.
    -   **De `in_process` a `completed`:** El `resultingProduct` (producto resultante) **se suma** al stock físico del almacén de destino.
    -   **Cancelación:** Si una orden `in_process` se anula, se debería implementar la lógica para revertir el consumo de `sourceMaterials`. (Oportunidad de mejora).

---

## 3. Estado Actual y Próximos Pasos

La arquitectura de negocio ha sido robustecida significativamente. Las inconsistencias de doble descuento de stock y el manejo de productos compuestos han sido **solucionadas**. Además, la adición de la facturación directa ha hecho el sistema mucho más flexible.

**Posibles Próximos Pasos:**

1.  **Facturación Agrupada:** Permitir generar una única factura a partir de **múltiples remitos** de un mismo cliente.
2.  **Ajustes de Inventario Manuales:** Crear una interfaz para realizar ajustes manuales de stock (por rotura, pérdida o conteo físico), generando los `CashFlowEntry` correspondientes si se trata de una pérdida.
3.  **Reversión de Stock en Cancelaciones:** Implementar la lógica para que al cancelar una Orden de Trabajo `in_process`, el stock de los materiales de origen se restituya automáticamente.
