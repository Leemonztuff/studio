
# Modelo de Datos en Firestore para PymeWise

Este documento detalla la estructura de la base de datos NoSQL en Cloud Firestore, diseñada para soportar una arquitectura multi-inquilino (multiempresa) de forma segura y escalable.

## 1. Estructura Global Multi-Inquilino

La base de la arquitectura es la colección `companies`. Cada documento dentro de esta colección representa a una empresa cliente del SaaS. Toda la información específica de una empresa (sus clientes, productos, ventas, etc.) estará anidada dentro de su propio documento, garantizando un aislamiento completo de los datos.

```
/companies/{companyId}/
  - info (documento)
  - clients (colección)
  - products (colección)
  - suppliers (colección)
  - sales (colección)
  - quotes (colección)
  - shipments (colección)
  - carriers (colección)
  - purchases (colección)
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

#### Documento de Información (`companies/{companyId}/info`)

Almacena los metadatos de la empresa.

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
  - Estas operaciones se realizan mediante transacciones en el backend (`useSales` hook) para garantizar la consistencia de los datos.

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

### 2.6. Ventas (`sales`)

Registros de todas las ventas realizadas.

- **Colección:** `companies/{companyId}/sales`
- **Documento:** `{saleId}`

#### Esquema JSON (`sales/{saleId}`)

```json
{
  "saleNumber": "string", // Número de factura/remito
  "clientId": "string",
  "clientName": "string", // Denormalizado para visualización rápida
  "date": "timestamp",
  "status": "string", // "completed", "pending", "cancelled"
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
  "pdfUrl": "string" // URL al PDF de la venta en Firebase Storage
}
```

- **Optimización:** Denormalizar `clientName` y `productName`/`type` en los ítems evita tener que hacer `joins` (lecturas adicionales) al listar o ver una venta. Los totales se pre-calculan y guardan para no tener que sumarlos en cada lectura.

---

### 2.7. Presupuestos (`quotes`)

Registros de presupuestos o cotizaciones enviadas a clientes.

- **Colección:** `companies/{companyId}/quotes`
- **Documento:** `{quoteId}`

#### Esquema JSON (`quotes/{quoteId}`)

```json
{
  "quoteNumber": "string",
  "clientId": "string",
  "clientName": "string",
  "date": "timestamp",
  "validUntil": "timestamp", // Fecha de vencimiento del presupuesto
  "status": "string", // "draft" | "sent" | "accepted" | "rejected"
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
  "relatedSaleId": "string" // ID de la venta si fue aceptado y convertido
}
```

---

### 2.8. Envíos (`shipments`)

Registros de los despachos de mercadería asociados a las ventas.

- **Colección:** `companies/{companyId}/shipments`
- **Documento:** `{shipmentId}`

#### Esquema JSON (`shipments/{shipmentId}`)

```json
{
  "saleId": "string",
  "saleNumber": "string",
  "clientId": "string",
  "clientName": "string",
  "shippingAddress": "string",
  "transportCompany": "string", // Se convertirá en transportCompanyId
  "trackingNumber": "string",
  "status": "string", // "pending" | "in_transit" | "delivered" | "cancelled"
  "dispatchDate": "timestamp",
  "estimatedDeliveryDate": "timestamp",
  "notes": "string",
  "createdAt": "timestamp"
}
```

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


### 2.10. Caja y Bancos (`cash_entries`)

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
  "relatedDocId": "string", // Opcional, ID de la venta o compra relacionada
  "balance": "number" // Saldo acumulado *después* de esta transacción
}
```

- **Optimización:** El campo `balance` representa el saldo de la caja *en ese momento*. Para obtener el saldo actual, solo necesitamos leer el último documento ordenado por fecha. Esto es mucho más eficiente que sumar todos los movimientos cada vez. Se mantiene con Cloud Functions o transacciones.

---

## 3. Definición de Índices

Para que las consultas complejas y el ordenamiento sean eficientes, se necesitarán los siguientes índices compuestos en Firestore. Deben crearse desde la consola de Firebase o definirse en `firestore.indexes.json`.

1.  **Ventas por Cliente y Fecha:** Para ver el historial de un cliente.
    - **Colección:** `sales`
    - **Campos:** `clientId` (ascendente), `date` (descendente)

2.  **Ventas por Estado y Fecha:** Para filtrar ventas pendientes, canceladas, etc.
    - **Colección:** `sales`
    - **Campos:** `status` (ascendente), `date` (descendente)

3.  **Presupuestos por Estado y Fecha:**
    - **Colección:** `quotes`
    - **Campos:** `status` (ascendente), `date` (descendente)

4.  **Movimientos de Caja por Fecha:** Para obtener el balance mensual/diario.
    - **Colección:** `cash_entries`
    - **Campos:** `date` (descendente)

5.  **Productos por Estado y Nombre:** Para listar productos activos y ordenarlos.
    - **Colección:** `products`
    - **Campos:** `status` (ascendente), `name` (ascendente)

6.  **Envíos por Estado y Fecha:** Para filtrar envíos por su estado.
    - **Colección:** `shipments`
    - **Campos:** `status` (ascendente), `dispatchDate` (descendente)

---

Este modelo de datos proporciona una base sólida y escalable. Las colecciones para `purchases`, `work_orders` y `accounting` seguirían una lógica similar, anidadas siempre bajo el `companyId` correspondiente. ¿Te parece bien esta estructura para comenzar?
