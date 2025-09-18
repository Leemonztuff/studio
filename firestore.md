# Modelo de Datos en Firestore para PymeWise

Este documento detalla la estructura de la base de datos NoSQL en Cloud Firestore, diseñada para soportar una arquitectura multi-inquilino (multiempresa) de forma segura y escalable.

## 1. Estructura Global Multi-Inquilino

La base de la arquitectura es la colección `companies`. Cada documento dentro de esta colección representa a una empresa cliente del SaaS. Toda la información específica de una empresa (sus clientes, productos, ventas, etc.) estará anidada dentro de su propio documento, garantizando un aislamiento completo de los datos.

```
/companies/{companyId}/
  - info (colección, con un único doc 'data')
  - members (colección)
  - clients (colección)
  - products (colección)
  - supplies (colección) // Materias primas y componentes
  - suppliers (colección)
  - orders (colección)
  - proforma_invoices (colección)
  - delivery_notes (colección)
  - invoices (colección)
  - receipts (colección)
  - carriers (colección)
  - purchases (colección)
  - expenses (colección)
  - cash_flow_entries (colección)
  - treasury_accounts (colección) // Cuentas de Caja/Bancos
  - work_orders (colección) // Órdenes de Producción/Transformación
  - production_batches (colección) // Lotes de Producción para seguimiento
  - covenants (colección)
  - pricelists (colección)
  - warehouses (colección)
  - notifications (colección)
  - inventory_adjustments (colección)
```

Además, existirán colecciones a nivel raíz para los usuarios, las invitaciones y la gestión de suscripciones del SaaS.

```
/users/{userId}
/invitations/{invitationId}
/products/{productId} // Planes del SaaS (ej: Básico, Pro)
/customers/{userId}/subscriptions/{subscriptionId} // Suscripciones de Stripe
```

---

## 2. Colecciones y Documentos Detallados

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
    "companyId_1": "admin",
    "companyId_2": "salesperson"
  },
  "stripeId": "string"
}
```

- **Campos Clave:**
  - `uid`: Identificador único del usuario, el mismo que en Firebase Auth.
  - `companies`: Un mapa donde la clave es el `companyId` y el valor es el rol del usuario en esa empresa. Este mapa es la fuente de verdad para determinar las membresías.
  - `stripeId`: ID del objeto `Customer` en Stripe, asociado a este usuario.

---

### 2.2. `invitations`

Almacena las invitaciones pendientes para que nuevos usuarios se unan a una empresa. Se usa una colección raíz para permitir la búsqueda antes de que el usuario pertenezca a una empresa.

- **Colección:** `/invitations`
- **Documento:** `{invitationId}`

#### Esquema JSON (`invitations/{invitationId}`)

```json
{
    "companyId": "string",
    "companyName": "string",
    "email": "string",
    "role": "string",
    "status": "string",
    "invitedBy": "string",
    "acceptedByUid": "string",
    "createdAt": "timestamp",
    "acceptedAt": "timestamp"
}
```

---

### 2.3. Colecciones de Suscripciones (Billing)

Estas colecciones gestionan los planes del SaaS y las suscripciones de los clientes, y están diseñadas para integrarse con Stripe.

#### 2.3.1. Planes del SaaS (`products`)

- **Colección:** `/products`
- **Documento:** `{productId}`

##### Esquema JSON (`products/{productId}`)
```json
{
    "name": "string",
    "description": "string",
    "active": "boolean",
    "role": "string",
    "prices": [
        {
            "priceId": "string",
            "active": "boolean",
            "currency": "string",
            "unit_amount": "number",
            "type": "recurring",
            "interval": "month"
        }
    ]
}
```

#### 2.3.2. Suscripciones del Cliente (`customers`)

- **Colección:** `/customers/{userId}/subscriptions`
- **Documento:** `{subscriptionId}` (ID de la suscripción en Stripe)

##### Esquema JSON (`customers/{userId}/subscriptions/{subscriptionId}`)
```json
{
    "status": "string",
    "price": "reference",
    "product": "reference",
    "current_period_start": "timestamp",
    "current_period_end": "timestamp",
    "cancel_at_period_end": "boolean",
    "ended_at": "timestamp"
}
```
---

### 2.4. `companies`

Colección raíz que contiene todas las empresas registradas.

- **Colección:** `/companies`
- **Sub-Colección:** `{companyId}`

Dentro de cada `companyId`, tendremos un documento de información y las colecciones de datos.

#### Colección de Información (`companies/{companyId}/info`)

Almacena los metadatos de la empresa.

- **Documento:** `companies/{companyId}/info/data`

##### Esquema JSON

```json
{
  "name": "string",
  "taxId": "string",
  "iibb": "string",
  "activityStartDate": "string",
  "address": "string",
  "phone": "string",
  "email": "string",
  "currency": "string",
  "logoUrl": "string",
  "createdAt": "timestamp",
  "ownerUid": "string"
}
```

#### Colección de Miembros (`companies/{companyId}/members`)

Almacena una copia de los datos públicos de los miembros del equipo para facilitar las consultas de listado.

- **Documento:** `companies/{companyId}/members/{userId}`

##### Esquema JSON

```json
{
  "uid": "string",
  "email": "string",
  "displayName": "string",
  "photoURL": "string",
  "role": "string"
}
```

---

### 2.5. Productos (`products` dentro de `companies`)

- **Colección:** `companies/{companyId}/products`
- **Documento:** `{productId}`

#### Esquema JSON
```json
{
  "name": "string",
  "description": "string",
  "type": "string", // "product" | "service"
  "price": "number",
  "cost": "number",
  "status": "string", // "active" | "archived"
  "imageUrl": "string",
  "stockTracking": "boolean",
  "stock": {
    "{warehouseId_1}": {
      "physical": "number",
      "committed": "number"
    }
  },
  "composition": [
    {
      "supplyId": "string",
      "quantity": "number"
    }
  ],
  "createdAt": "timestamp"
}
```

---

### 2.6. Insumos (`supplies`)

- **Colección:** `companies/{companyId}/supplies`
- **Documento:** `{supplyId}`

#### Esquema JSON
```json
{
    "name": "string",
    "description": "string",
    "cost": "number",
    "stockTracking": "boolean",
    "imageUrl": "string",
    "stock": {
        "{warehouseId_1}": "number" // Stock físico
    },
    "createdAt": "timestamp"
}
```

---

### 2.7. Notas de Pedido (`orders`)

- **Colección:** `companies/{companyId}/orders`
- **Documento:** `{orderId}`

#### Esquema JSON
```json
{
    "orderNumber": "string",
    "clientId": "string",
    "clientName": "string",
    "date": "timestamp",
    "status": "string", // "pending" | "completed" | "cancelled"
    "items": "array",
    "subtotal": "number",
    "taxAmount": "number",
    "total": "number",
    "origin": "string", // "dashboard" | "portal"
    "warehouseId": "string", // Almacén desde donde se comprometió el stock
    "relatedDeliveryNoteId": "string",
    "relatedInvoiceId": "string",
    "notes": "string",
    "createdAt": "timestamp"
}
```

---

### 2.8. Remitos (`delivery_notes`)

- **Colección:** `companies/{companyId}/delivery_notes`
- **Documento:** `{deliveryNoteId}`

#### Esquema JSON
```json
{
    "deliveryNoteNumber": "string",
    "orderId": "string",
    "clientId": "string",
    "clientName": "string",
    "shippingAddress": "string",
    "warehouseId": "string", // Almacén de origen del envío
    "carrierId": "string",
    "carrierName": "string",
    "trackingNumber": "string",
    "status": "string", // "pending" | "in_transit" | "delivered" | "cancelled"
    "dispatchDate": "timestamp",
    "estimatedDeliveryDate": "timestamp",
    "items": "array",
    "relatedInvoiceId": "string",
    "notes": "string",
    "numberOfPackages": "number",
    "createdAt": "timestamp"
}
```

---

### 2.9. Facturas de Venta (`invoices`)

- **Colección:** `companies/{companyId}/invoices`
- **Documento:** `{invoiceId}`

#### Esquema JSON
```json
{
    "invoiceNumber": "string",
    "afipNumber": "string",
    "cae": "string",
    "caeDueDate": "string",
    "clientId": "string",
    "clientName": "string",
    "date": "timestamp",
    "status": "string", // "pending" | "partially_paid" | "paid" | "cancelled" | "authorized"
    "items": "array",
    "subtotal": "number",
    "taxAmount": "number",
    "total": "number",
    "totalPaid": "number",
    "pendingAmount": "number",
    "orderId": "string",
    "deliveryNoteId": "string",
    "notes": "string",
    "createdAt": "timestamp"
}
```

---

### 2.10. Recibos de Cobranza (`receipts`)

- **Colección:** `companies/{companyId}/receipts`
- **Documento:** `{receiptId}`

#### Esquema JSON
```json
{
    "receiptNumber": "string",
    "clientId": "string",
    "clientName": "string",
    "date": "timestamp",
    "amount": "number",
    "treasuryAccountId": "string", // Cuenta de destino del cobro
    "imputations": [
        {
            "invoiceId": "string",
            "amount": "number"
        }
    ],
    "notes": "string",
    "createdAt": "timestamp"
}
```

---

### 2.11. Órdenes de Trabajo (`work_orders`)

- **Colección:** `companies/{companyId}/work_orders`
- **Documento:** `{workOrderId}`

#### Esquema JSON
```json
{
    "workOrderNumber": "string",
    "description": "string",
    "status": "string", // "pending" | "in_process" | "completed" | "cancelled"
    "sourceWarehouseId": "string",
    "destinationWarehouseId": "string",
    "date": "timestamp",
    "completedDate": "timestamp",
    "sourceMaterials": [
        {
            "itemId": "string",
            "itemType": "string", // "product" | "supply"
            "itemName": "string",
            "quantity": "number"
        }
    ],
    "resultingProduct": {
        "itemId": "string",
        "itemType": "string", // "product" | "supply"
        "itemName": "string",
        "quantity": "number"
    },
    "notes": "string",
    "createdAt": "timestamp"
}
```

---

### 2.12. Lotes de Producción (`production_batches`)

- **Colección:** `companies/{companyId}/production_batches`
- **Documento:** `{batchId}`

#### Esquema JSON
```json
{
    "batchNumber": "string", // Mismo que workOrderNumber
    "productName": "string",
    "quantity": "number",
    "status": "string", // "pending" | "in_process" | "completed" | "cancelled"
    "workOrderId": "string",
    "createdAt": "timestamp",
    "updatedAt": "timestamp"
}
```

---

### 2.13. Ajustes de Inventario (`inventory_adjustments`)

- **Colección:** `companies/{companyId}/inventory_adjustments`
- **Documento:** `{adjustmentId}`

#### Esquema JSON
```json
{
    "adjustmentNumber": "string",
    "warehouseId": "string",
    "warehouseName": "string",
    "date": "timestamp",
    "items": [
        {
            "itemId": "string",
            "itemType": "string", // "product" | "supply"
            "itemName": "string",
            "countedQuantity": "number",
            "previousQuantity": "number",
            "variance": "number"
        }
    ],
    "notes": "string",
    "createdAt": "timestamp"
}
```
