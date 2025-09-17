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
  - orders (colección)
  - proforma_invoices (colección)
  - delivery_notes (colección)
  - invoices (colección)
  - receipts (colección)
  - carriers (colección)
  - purchases (colección)
  - expenses (colección)
  - cash_entries (colección)
  - work_orders (colección)
  - covenants (colección)
  - pricelists (colección)
  - warehouses (colección) // NUEVO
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

### 2.3. Almacenes (`warehouses`) - NUEVO

Define los diferentes depósitos o almacenes físicos donde se guarda el inventario.

- **Colección:** `companies/{companyId}/warehouses`
- **Documento:** `{warehouseId}`

#### Esquema JSON (`warehouses/{warehouseId}`)
```json
{
  "name": "string", // ej: "Depósito Principal", "Local Centro"
  "description": "string", // ej: "Almacén para materia prima"
  "isDefault": "boolean", // Indica si es el almacén por defecto
  "createdAt": "timestamp"
}
```

---

### 2.4. Productos y Servicios (`products`)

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
  "price": "number", // Precio de venta (general/base)
  "cost": "number", // Costo de adquisición
  "taxRate": "number", // Tasa de impuesto (ej: 0.21 para 21%)
  "stockTracking": "boolean", // Habilita o deshabilita el control de stock
  "stock": { // AHORA ES UN MAPA
    "{warehouseId_1}": 100,
    "{warehouseId_2}": 50
  },
  "productClass": "string", // "final_product" | "raw_material" | "hybrid"
  "composition": [
      {
          "productId": "string",
          "quantity": "number"
      }
  ],
  "imageUrl": "string",
  "createdAt": "timestamp",
  "updatedAt": "timestamp",
  "status": "string" // "active" | "archived"
}
```

- **Cambio Clave:**
    - `stock`: Ya no es un número. Ahora es un mapa donde cada clave es un `warehouseId` y el valor es la cantidad de stock en ese almacén específico.

---

### 2.5. Listas de Precios (`pricelists`)

Permite definir precios personalizados para diferentes grupos de clientes.

- **Colección:** `companies/{companyId}/pricelists`
- **Documento:** `{pricelistId}`

#### Esquema JSON (`pricelists/{pricelistId}`)
```json
{
  "name": "string", // ej: "Lista Mayorista", "Lista Minorista"
  "description": "string",
  "createdAt": "timestamp",
  "prices": {
    "{productId_1}": 1500.50,
    "{productId_2}": 890.00
  }
}
```
- **Campos Clave:**
  - `name`: Nombre identificatorio de la lista.
  - `prices`: Un mapa donde cada clave es un `productId` y el valor es el precio específico para ese producto en esta lista. Si un producto no está en este mapa, se usará su precio base del documento del producto.

---

### 2.6. Convenios (`covenants`)

Acuerdos comerciales que se asignan a los clientes y que pueden estar ligados a una lista de precios. Contiene las reglas de negocio específicas.

- **Colección:** `companies/{companyId}/covenants`
- **Documento:** `{covenantId}`

#### Esquema JSON (`covenants/{covenantId}`)
```json
{
  "name": "string",
  "description": "string",
  "pricelistId": "string",
  "defaultDocumentType": "string", // "order" | "proforma"
  "applyTax": "boolean",
  "taxRate": "number",
  "discountPercentage": "number",
  "promotions": [
    {
      "type": "buy_x_get_y",
      "buyQuantity": "number",
      "getQuantity": "number"
    }
  ],
  "hasFreeShipping": "boolean",
  "freeShippingThreshold": "number",
  "aiSplitPrompt": "string", // NEW
  "createdAt": "timestamp"
}
```
- **Campos Clave:**
  - `pricelistId`: Vincula este convenio a una lista de precios específica.
  - `applyTax`: Si es `false`, las transacciones bajo este convenio no calculan IVA.
  - `taxRate`: Porcentaje de IVA a aplicar (ej: `0.21`).
  - `discountPercentage`: Descuento a aplicar sobre el subtotal (ej: `10` para un 10%).
  - `promotions`: Un array de objetos de promoción.
  - `hasFreeShipping`: Habilita el envío gratuito.
  - `freeShippingThreshold`: Cantidad de unidades totales a partir de la cual se activa el envío gratis.
  - `aiSplitPrompt`: Instrucción de texto por defecto para la IA de división de pedidos.

---

### 2.7. Clientes (`clients`)

Registros de los clientes de la empresa.

- **Colección:** `companies/{companyId}/clients`
- **Documento:** `{clientId}`

#### Esquema JSON (`clients/{clientId}`)

```json
{
  "clientNumber": "string", // ej: "C-00001"
  "name": "string",
  "taxId": "string", // CUIT, DNI, etc.
  "taxCondition": "string", // "Consumidor Final", "Monotributista", etc.
  "email": "string",
  "phone": "string",
  "address": "string",
  "notes": "string",
  "covenantId": "string", // ID del convenio asignado
  "createdAt": "timestamp",
  "totalSpent": "number", // Denormalizado para reportes rápidos
  "lastPurchaseDate": "timestamp" // Denormalizado
}
```

---

### 2.8. Compras (`purchases`)

Registros de las compras a proveedores.

- **Colección:** `companies/{companyId}/purchases`
- **Documento:** `{purchaseId}`

#### Esquema JSON (`purchases/{purchaseId}`)

```json
{
  "purchaseNumber": "string",
  "supplierId": "string",
  "supplierName": "string",
  "date": "timestamp",
  "status": "string", // "pending" | "received" | "cancelled"
  "warehouseId": "string", // NUEVO: Almacén de destino
  "items": [
    {
      "productId": "string",
      "productName": "string",
      "quantity": "number",
      "unitCost": "number"
    }
  ],
  "total": "number",
  "notes": "string",
  "createdAt": "timestamp"
}
```
- **Cambio Clave:**
    - `warehouseId`: ID del almacén al que ingresará la mercadería de esta compra.


---


### 2.9. Recibos (`receipts`)

Comprobantes de pago emitidos, generalmente por anticipos de proformas.

- **Colección:** `companies/{companyId}/receipts`
- **Documento:** `{receiptId}`

#### Esquema JSON (`receipts/{receiptId}`)
```json
{
    "receiptNumber": "string", // e.g., "RC-00001"
    "proformaId": "string",
    "proformaNumber": "string",
    "clientId": "string",
    "clientName": "string",
    "date": "timestamp",
    "amount": "number",
    "paymentMethod": "string", // "cash", "bank_transfer", etc.
    "notes": "string",
    "createdAt": "timestamp"
}
```
- **Campos Clave:**
  - `receiptNumber`: Número correlativo del recibo.
  - `proformaId`: Vínculo a la factura proforma que se está pagando.

---

(El resto del documento continúa con las otras colecciones)

## 3. Definición de Índices

... (se mantienen los índices existentes, y se añade uno para recibos)

9.  **Recibos por Fecha:**
    - **Colección:** `receipts`
    - **Campos:** `date` (descendente)

10. **Clientes por Número de Cliente:**
    - **Colección:** `clients`
    - **Campos:** `clientNumber` (descendente)
```