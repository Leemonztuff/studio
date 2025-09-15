
# Modelo de Datos en Firestore para PymeWise

Este documento detalla la estructura de la base de datos NoSQL en Cloud Firestore, diseñada para soportar una arquitectura multi-inquilino (multiempresa) de forma segura y escalable.

## 1. Estructura Global Multi-Inquilino

La base de la arquitectura es la colección `companies`. Cada documento dentro de esta colección representa a una empresa cliente del SaaS. Toda la información específica de una empresa (sus clientes, productos, ventas, etc.) estará anidada dentro de su propio documento, garantizando un aislamiento completo de los datos.

```
/companies/{companyId}/
  - info (colección, con un único doc 'data')
  - clients (colección)
  - products (colección)
  - suppliers (colección)
  - proforma_invoices (colección)
  - delivery_notes (colección)
  - invoices (colección)
  - carriers (colección)
  - purchases (colección)
  - expenses (colección)
  - cash_entries (colección)
  - work_orders (colección)
  - ...
```

Además, existirá una colección a nivel raíz para los usuarios de la plataforma:

```
/users/{userId}
```

---

## 2. Colecciones y Documentos

### 2.1. `users`

Almacena la información de cada usuario registrado en la plataforma, independientemente de las empresas a las que pertenezca.

- **Colección:** `/users`
- **Documento:** `{userId}` (UID de Firebase Auth)

#### Esquema JSON (`users/{userId}`)

```json
{
  "uid": "string",
  "email": "string",
  "displayName": "string",
  "photoURL": "string",
  "createdAt": "timestamp",
  "companies": {
    "{companyId_1}": "admin",
    "{companyId_2}": "salesperson"
  }
}
```

- **Campos Clave:**
  - `uid`: Identificador único del usuario, el mismo que en Firebase Auth.
  - `companies`: Un mapa donde la clave es el `companyId` y el valor es el rol del usuario en esa empresa (`admin`, `accountant`, `salesperson`, `operator`). Esto es fundamental para las reglas de seguridad y para saber qué empresas mostrarle a cada usuario.

---

### 2.2. `companies`

Colección raíz que contiene todas las empresas registradas.

- **Colección:** `/companies`
- **Sub-Colección:** `{companyId}`

Dentro de cada `companyId`, tendremos un documento de información y las colecciones de datos.

#### Colección de Información (`companies/{companyId}/info`)

Almacena los metadatos de la empresa. Para seguir un patrón común, los datos se guardan en un único documento llamado `data` dentro de esta colección.

- **Documento:** `companies/{companyId}/info/data`

##### Esquema JSON

```json
{
  "name": "string",
  "taxId": "string", // CUIT, NIF, etc.
  "address": "string",
  "phone": "string",
  "currency": "string", // "USD", "EUR", "ARS"
  "logoUrl": "string",
  "createdAt": "timestamp",
  "ownerUid": "string" // UID del usuario que creó la empresa
}
```

---

### 2.3. Productos y Servicios (`products`)

Catálogo de artículos y servicios que ofrece la empresa.

- **Colección:** `companies/{companyId}/products`
- **Documento:** `{productId}`

#### Esquema JSON (`products/{productId}`)

```json
{
  "name": "string",
  "description": "string",
  "type": "string", // "product" | "service"
  "sku": "string", // Código de producto
  "price": "number", // Precio de venta
  "cost": "number", // Costo de adquisición
  "taxRate": "number", // Tasa de impuesto (ej: 0.21 para 21%)
  "stock": "number", // Solo aplica si type es "product"
  "stockTracking": "boolean", // Habilita o deshabilita el control de stock
  "imageUrl": "string",
  "createdAt": "timestamp",
  "updatedAt": "timestamp",
  "status": "string" // "active" | "archived"
}
```

- **Optimización:** Campo `type` para filtrar rápidamente entre productos y servicios. `status` para archivado lógico.

---

### 2.4. Clientes (`clients`)

Registros de los clientes de la empresa.

- **Colección:** `companies/{companyId}/clients`
- **Documento:** `{clientId}`

#### Esquema JSON (`clients/{clientId}`)

```json
{
  "name": "string",
  "taxId": "string", // CUIT, DNI, etc.
  "taxCondition": "string", // "Consumidor Final", "Monotributista", etc.
  "email": "string",
  "phone": "string",
  "address": "string",
  "notes": "string",
  "createdAt": "timestamp",
  "totalSpent": "number", // Denormalizado para reportes rápidos
  "lastPurchaseDate": "timestamp" // Denormalizado
}
```

- **Optimización y Denormalización:**
  - `totalSpent`: Se actualiza con `increment()` de Firestore cada vez que una venta se completa. Representa el gasto total histórico del cliente.
  - `lastPurchaseDate`: Se actualiza con la fecha de la venta cada vez que una venta se completa. Permite encontrar rápidamente a los clientes más recientes.
  - Estas operaciones se realizan mediante transacciones en el backend (`useInvoices` hook) para garantizar la consistencia de los datos.

---

### 2.5. Proveedores (`suppliers`)

Registros de los proveedores de la empresa.

- **Colección:** `companies/{companyId}/suppliers`
- **Documento:** `{supplierId}`

#### Esquema JSON (`suppliers/{supplierId}`)

```json
{
  "name": "string",
  "taxId": "string",
  "email": "string",
  "phone": "string",
  "address": "string",
  "category": "string", // ej: "Materia Prima", "Servicios", "Logística"
  "notes": "string",
  "createdAt": "timestamp"
}
```

---

### 2.6. Facturas Proforma (`proforma_invoices`)

Ofertas comerciales o borradores de facturas. No tienen validez fiscal.

- **Colección:** `companies/{companyId}/proforma_invoices`
- **Documento:** `{proformaId}`

#### Esquema JSON (`proforma_invoices/{proformaId}`)

```json
{
  "clientId": "string",
  "clientName": "string",
  "date": "timestamp",
  "validUntil": "timestamp", // Fecha de vencimiento de la oferta
  "status": "string", // "pending" | "completed" | "cancelled" (pending: esperando remito, completed: remito generado)
  "items": [
    {
      "productId": "string",
      "productName": "string",
      "quantity": "number",
      "unitPrice": "number"
    }
  ],
  "subtotal": "number",
  "taxAmount": "number",
  "total": "number",
  "notes": "string",
  "relatedDeliveryNoteId": "string" // ID del remito si fue generado
}
```
- **Nota:** No lleva numeración secuencial oficial. Se puede usar el ID del documento como referencia.

---

### 2.7. Remitos (`delivery_notes`)

Registros de los despachos de mercadería asociados a las proformas.

- **Colección:** `companies/{companyId}/delivery_notes`
- **Documento:** `{deliveryNoteId}`

#### Esquema JSON (`delivery_notes/{deliveryNoteId}`)

```json
{
  "deliveryNoteNumber": "string", // ej. REM-001
  "proformaId": "string",
  "clientId": "string",
  "clientName": "string",
  "shippingAddress": "string",
  "carrierId": "string",
  "carrierName": "string",
  "trackingNumber": "string",
  "status": "string", // "pending" | "in_transit" | "delivered" | "cancelled"
  "dispatchDate": "timestamp",
  "estimatedDeliveryDate": "timestamp",
  "notes": "string",
  "createdAt": "timestamp",
  "relatedInvoiceId": "string" // ID de la factura si fue generada
}
```

---

### 2.8. Facturas de Venta (`invoices`)

Registros de todas las facturas emitidas para cobranza.

- **Colección:** `companies/{companyId}/invoices`
- **Documento:** `{invoiceId}`

#### Esquema JSON (`invoices/{invoiceId}`)

```json
{
  "invoiceNumber": "string", // ej. FAC-001
  "clientId": "string",
  "clientName": "string", // Denormalizado para visualización rápida
  "date": "timestamp",
  "status": "string", // "pending", "paid", "cancelled"
  "items": [
    {
      "productId": "string",
      "productName": "string",
      "quantity": "number",
      "unitPrice": "number",
      "type": "string" // "product" | "service", denormalizado del producto
    }
  ],
  "subtotal": "number",
  "taxAmount": "number",
  "total": "number",
  "paymentMethod": "string", // "cash", "credit_card", "bank_transfer"
  "sellerId": "string", // UID del vendedor
  "proformaId": "string", // Opcional, si viene de una proforma
  "deliveryNoteId": "string" // Opcional, si viene de un remito
}
```

- **Optimización:** Denormalizar `clientName` y `productName`/`type` en los ítems evita tener que hacer `joins` (lecturas adicionales) al listar o ver una factura. Los totales se pre-calculan y guardan.

---

### 2.9. Transportistas (`carriers`)

Empresas de transporte con las que trabaja la pyme.

- **Colección:** `companies/{companyId}/carriers`
- **Documento:** `{carrierId}`

#### Esquema JSON (`carriers/{carrierId}`)

```json
{
  "name": "string",
  "email": "string",
  "phone": "string",
  "address": "string",
  "trackingUrl": "string", // ej: https://correoargentino.com.ar/seguimiento?id=
  "notes": "string",
  "createdAt": "timestamp"
}
```

---

### 2.10. Compras (`purchases`)

Registros de las compras realizadas a proveedores.

- **Colección:** `companies/{companyId}/purchases`
- **Documento:** `{purchaseId}`

#### Esquema JSON (`purchases/{purchaseId}`)
```json
{
  "purchaseNumber": "string",
  "supplierId": "string",
  "supplierName": "string", // Denormalizado
  "date": "timestamp",
  "status": "string", // "pending", "received", "cancelled"
  "items": [
    {
      "productId": "string",
      "productName": "string",
      "quantity": "number",
      "unitCost": "number"
    }
  ],
  "total": "number",
  "notes": "string"
}
```

---

### 2.11. Gastos (`expenses`)

Registros de gastos operativos que no son compras de inventario.

- **Colección:** `companies/{companyId}/expenses`
- **Documento:** `{expenseId}`

#### Esquema JSON (`expenses/{expenseId}`)
```json
{
  "date": "timestamp",
  "description": "string",
  "amount": "number",
  "category": "string", // Ej: "Alquiler", "Servicios Públicos", "Sueldos", "Marketing"
  "paymentMethod": "string", // "cash", "bank_transfer", etc.
  "notes": "string"
}
```

---

### 2.12. Caja y Bancos (`cash_entries`)

Movimientos de entrada y salida de dinero.

- **Colección:** `companies/{companyId}/cash_entries`
- **Documento:** `{entryId}`

#### Esquema JSON (`cash_entries/{entryId}`)

```json
{
  "date": "timestamp",
  "description": "string",
  "type": "string", // "income" | "expense"
  "amount": "number", // Siempre positivo, el tipo define la operación
  "category": "string", // "Venta", "Compra", "Sueldo", "Servicios"
  "paymentMethod": "string", // "cash", "bank_transfer", etc.
  "relatedDocId": "string", // Opcional, ID de la factura o compra relacionada
  "balance": "number" // Saldo acumulado *después* de esta transacción
}
```

- **Optimización:** El campo `balance` representa el saldo de la caja *en ese momento*. Para obtener el saldo actual, solo necesitamos leer el último documento ordenado por fecha. Esto es mucho más eficiente que sumar todos los movimientos cada vez. Se mantiene con Cloud Functions o transacciones.

---

## 3. Definición de Índices

Para que las consultas complejas y el ordenamiento sean eficientes, se necesitarán los siguientes índices compuestos en Firestore. Deben crearse desde la consola de Firebase o definirse en `firestore.indexes.json`.

1.  **Facturas por Cliente y Fecha:**
    - **Colección:** `invoices`
    - **Campos:** `clientId` (ascendente), `date` (descendente)

2.  **Facturas por Estado y Fecha:**
    - **Colección:** `invoices`
    - **Campos:** `status` (ascendente), `date` (descendente)

3.  **Proformas por Estado y Fecha:**
    - **Colección:** `proforma_invoices`
    - **Campos:** `status` (ascendente), `date` (descendente)

4.  **Movimientos de Caja por Fecha:**
    - **Colección:** `cash_entries`
    - **Campos:** `date` (descendente)

5.  **Productos por Estado y Nombre:**
    - **Colección:** `products`
    - **Campos:** `status` (ascendente), `name` (ascendente)

6.  **Remitos por Estado y Fecha:**
    - **Colección:** `delivery_notes`
    - **Campos:** `status` (ascendente), `dispatchDate` (descendente)

7.  **Compras por Proveedor y Fecha:**
    - **Colección:** `purchases`
    - **Campos:** `supplierId` (ascendente), `date` (descendente)

8.  **Gastos por Categoría y Fecha:**
    - **Colección:** `expenses`
    - **Campos:** `category` (ascendente), `date` (descendente)


---

Este modelo de datos proporciona una base sólida y escalable, reflejando un flujo de negocio realista.
