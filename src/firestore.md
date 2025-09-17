
# Modelo de Datos en Firestore para PymeWise

Este documento detalla la estructura de la base de datos NoSQL en Cloud Firestore, diseñada para soportar una arquitectura multi-inquilino (multiempresa) de forma segura y escalable.

## 1. Estructura Global Multi-Inquilino

La base de la arquitectura es la colección `companies`. Cada documento dentro de esta colección representa a una empresa cliente del SaaS. Toda la información específica de una empresa (sus clientes, productos, ventas, etc.) estará anidada dentro de su propio documento, garantizando un aislamiento completo de los datos.

```
/companies/{companyId}/
  - info (colección, con un único doc 'data')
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
  "email": "string",
  "iibb": "string", // Ingresos Brutos
  "activityStartDate": "string", // Fecha de Inicio de Actividades
  "currency": "string", // "USD", "EUR", "ARS"
  "logoUrl": "string",
  "createdAt": "timestamp",
  "ownerUid": "string" // UID del usuario que creó la empresa
}
```

---

### 2.3. Cuentas de Tesorería (`treasury_accounts`)

Define las diferentes "cajas" o cuentas donde se gestiona el dinero.

- **Colección:** `companies/{companyId}/treasury_accounts`
- **Documento:** `{accountId}`

#### Esquema JSON (`treasury_accounts/{accountId}`)
```json
{
  "name": "string", // ej: "Caja Chica", "Banco Galicia", "MercadoPago"
  "type": "string", // "cash" | "bank" | "virtual"
  "initialBalance": "number",
  "currentBalance": "number",
  "isDefault": "boolean",
  "currency": "string", // ej: "ARS"
  "createdAt": "timestamp"
}
```
- **Campos Clave:**
  - `currentBalance`: Se actualizará con cada transacción para reflejar el saldo en tiempo real.

---

### 2.4. Entradas de Flujo de Caja (`cash_flow_entries`)

Un libro contable que registra cada movimiento de dinero.

- **Colección:** `companies/{companyId}/cash_flow_entries`
- **Documento:** `{entryId}`

#### Esquema JSON (`cash_flow_entries/{entryId}`)
```json
{
    "date": "timestamp",
    "type": "string", // "income" | "expense" | "transfer"
    "amount": "number",
    "treasuryAccountId": "string",
    "description": "string", // ej: "Pago Factura N-001", "Gasto en Publicidad"
    "relatedDocumentId": "string", // ej: invoiceId, expenseId, purchaseId
    "relatedDocumentType": "string", // ej: "invoice", "expense", "purchase"
    "createdAt": "timestamp"
}
```

---


### 2.5. Gastos (`expenses`)

Registra los gastos generales de la empresa.

- **Colección:** `companies/{companyId}/expenses`
- **Documento:** `{expenseId}`

#### Esquema JSON (`expenses/{expenseId}`)
```json
{
  "date": "timestamp",
  "description": "string",
  "amount": "number",
  "category": "string",
  "treasuryAccountId": "string", // Cuenta de la que salió el dinero
  "paymentMethod": "string", // "cash", "bank_transfer", etc.
  "notes": "string",
  "createdAt": "timestamp"
}
```

---

### 2.6. Clientes (`clients`)

- **Colección:** `companies/{companyId}/clients`
- **Documento:** `{clientId}`

```json
{
    "clientNumber": "string",
    "name": "string",
    "taxId": "string",
    "taxCondition": "string",
    "email": "string",
    "phone": "string",
    "address": "string",
    "balance": "number", // Saldo de la Cta. Cte. Negativo=Debe, Positivo=A favor
    "covenantId": "string",
    "notes": "string",
    "createdAt": "timestamp"
}
```

### 2.7. Facturas de Venta (`invoices`)

- **Colección:** `companies/{companyId}/invoices`
- **Documento:** `{invoiceId}`

```json
{
    "invoiceNumber": "string",
    "clientId": "string",
    "clientName": "string",
    "date": "timestamp",
    "status": "string", // "pending" | "partially_paid" | "paid" | "cancelled"
    "items": "array",
    "subtotal": "number",
    "taxAmount": "number",
    "total": "number",
    "totalPaid": "number",
    "pendingAmount": "number",
    "notes": "string",
    "createdAt": "timestamp"
}
```

### 2.8. Recibos de Cobranza (`receipts`)

- **Colección:** `companies/{companyId}/receipts`
- **Documento:** `{receiptId}`

```json
{
    "receiptNumber": "string",
    "clientId": "string",
    "clientName": "string",
    "date": "timestamp",
    "amount": "number",
    "treasuryAccountId": "string",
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
