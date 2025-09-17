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
    -   **Efecto en la Orden:** La `Order` original cambia su estado a `completed` y queda vinculada al remito.
    -   **Efecto en Stock:** **Ver Incongruencia #1 más abajo.**
    -   **Estado Inicial del Remito:** `pending`.

4.  **Generación de la Factura de Venta (`Invoice`):**
    -   **Origen:** Puede crearse de dos formas:
        1.  Manualmente desde el módulo "Facturas".
        2.  Generada a partir de un `DeliveryNote`.
    -   **Efecto en Cta. Cte.:** Al crearse con estado `pending`, el monto total de la factura **se resta** del `balance` del cliente (aumenta su deuda).
    -   **Efecto en Stock (cuando es `paid`):** **Ver Incongruencia #2 más abajo.**

5.  **Registro de un Pago (Creación de `Receipt`):**
    -   **Origen:** Se crea desde el módulo "Recibos" a través de un formulario específico.
    -   **Lógica Clave:** Se selecciona un cliente y el sistema muestra sus `Invoices` con saldo pendiente para imputar el pago.
    -   **Efectos Transaccionales:**
        1.  **Facturas:** Se actualiza el `totalPaid` y `pendingAmount` de cada factura imputada. Su estado cambia a `partially_paid` o `paid`.
        2.  **Cta. Cte. Cliente:** El `balance` del cliente **se incrementa** con el monto total del recibo (su deuda disminuye).
        3.  **Tesorería y Flujo de Caja:** Se registra el ingreso en la cuenta de tesorería y se crea el `CashFlowEntry`.

---

## 2. Flujo de Producción

1.  **Creación de la Orden de Trabajo (`WorkOrder`):**
    -   **Efecto Inicial:** Al crearse, se genera un `ProductionBatch` (Lote de Producción) asociado para su seguimiento.
2.  **Transición de Estados de la OT:**
    -   **De `pending` a `in_process`:** Los `sourceMaterials` (materiales de origen) **se descuentan** del stock del almacén de origen.
    -   **De `in_process` a `completed`:** El `resultingProduct` (producto resultante) **se suma** al stock del almacén de destino.

---

## 3. Análisis de Incongruencias y Oportunidades

### Incongruencia #1: Momento del Descuento de Stock en la Venta

-   **El Problema:** El sistema no tiene un criterio único para descontar el stock.
    1.  **Flujo Remito (`DeliveryNote`):** El stock se descuenta cuando el remito pasa a estado `in_transit` (en tránsito). Esto es lógico, representa la salida física de la mercadería.
    2.  **Flujo Factura (`Invoice`):** Cuando una factura manual se marca como `paid` (pagada), también descuenta stock.
-   **La Incongruencia:** ¿Qué sucede si se genera una factura a partir de un remito? El stock se descontaría **dos veces**: una cuando el remito se despacha y otra cuando la factura se paga. Esto es un error crítico que inflará negativamente el inventario.
-   **Solución Propuesta:** Establecer una regla clara: **el único documento que debe afectar el stock de salida es el Remito (`DeliveryNote`) al ser despachado**. La Factura (`Invoice`) solo debe gestionar la parte contable y de cuenta corriente, pero nunca el inventario. Debemos eliminar la lógica de descuento de stock del hook `useInvoices`.

### Incongruencia #2: Descuento de Stock para Productos Compuestos

-   **El Problema:** Al despachar un remito, el código intenta descontar el stock de los productos finales. Sin embargo, si un producto es "compuesto" (tiene una receta), lo correcto sería descontar el stock de sus **componentes** (insumos), no del producto final que se está "armando" para la venta.
-   **La Incongruencia:** El hook `useDeliveryNotes` descuenta el stock del ítem vendido (`productData.stockTracking`), pero tiene una lógica incompleta y errónea (`productData.productClass === 'final_product'`) para manejar productos compuestos, que no está bien implementada.
-   **Solución Propuesta:** Refinar la lógica en `useDeliveryNotes`. Al despachar un remito, se debe verificar si el producto vendido tiene una `composition`.
    -   Si **tiene receta**, se debe iterar sobre sus componentes y descontar el stock de cada **insumo** o **sub-producto**.
    -   Si **no tiene receta**, se descuenta el stock del producto final como se hace ahora.

### Oportunidad #3: Flujo de Facturación Directa sin Remito

-   **El Problema:** El sistema asume que casi toda venta implica un movimiento físico de mercadería (Pedido -> Remito -> Factura).
-   **La Oportunidad:** ¿Y si vendes un servicio o un producto digital? No necesitas un remito. Actualmente, tendrías que crear una factura manual, perdiendo la conexión con la nota de pedido original.
-   **Solución Propuesta:** Implementar un nuevo flujo **"Pedido -> Factura Directa"**. Esto añadiría una opción en el menú de acciones de una Nota de Pedido para "Facturar Directamente", generando una factura que herede todos los datos del pedido y lo marque como `completed`. Esto agilizaría enormemente la venta de servicios.

Estos tres puntos son clave para llevar la aplicación al siguiente nivel de profesionalismo y coherencia. ¿Por cuál te gustaría que empecemos a trabajar?