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
  - cash_entries (colección)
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

### 2.3. Almacenes (`warehouses`)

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

### 2.4. Productos (`products`)

Catálogo de artículos y servicios que la empresa **vende**.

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
  "cost": "number", // Costo de producción (calculado desde la receta o ingresado)
  "stockTracking": "boolean", // Habilita o deshabilita el control de stock
  "stock": { 
    "{warehouseId_1}": 100, // Mapa de stock por almacén
    "{warehouseId_2}": 50
  },
  "composition": [ // La "receta" del producto, usa insumos.
      {
          "supplyId": "string", // Referencia a un insumo
          "quantity": "number"
      }
  ],
  "imageUrl": "string",
  "createdAt": "timestamp",
  "updatedAt": "timestamp",
  "status": "string" // "active" | "archived"
}
```
- **Campos Clave:**
 - `composition`: Define los `supplies` (insumos) y las cantidades necesarias para fabricar una unidad de este producto. El stock de estos productos es calculado, no editable directamente.

---

### 2.5. Insumos (`supplies`)

Catálogo de materias primas y componentes que la empresa **compra** para producir.

- **Colección:** `companies/{companyId}/supplies`
- **Documento:** `{supplyId}`

#### Esquema JSON (`supplies/{supplyId}`)
```json
{
  "name": "string",
  "description": "string",
  "sku": "string",
  "cost": "number", // Costo de compra
  "stockTracking": "boolean",
  "stock": { 
    "{warehouseId_1}": 500, // Mapa de stock por almacén
    "{warehouseId_2}": 200
  },
  "imageUrl": "string",
  "createdAt": "timestamp",
  "updatedAt": "timestamp"
}
```

---

### 2.6. Órdenes de Trabajo (`work_orders`)

Gestiona el proceso de producción o transformación de inventario. Una OT consume materiales de origen para generar un producto resultante.

- **Colección:** `companies/{companyId}/work_orders`
- **Documento:** `{workOrderId}`

#### Esquema JSON (`work_orders/{workOrderId}`)
```json
{
    "workOrderNumber": "string", // ej: "OT-00001"
    "description": "string", // ej: "Serigrafiado de 100 potes"
    "status": "string", // "pending" | "in_process" | "completed" | "cancelled"
    "sourceWarehouseId": "string", // Almacén de donde salen los materiales
    "destinationWarehouseId": "string", // Almacén a donde entra el producto terminado
    "date": "timestamp",
    "completedDate": "timestamp",
    "sourceMaterials": [ // Materiales de origen, pueden ser productos o insumos
        {
            "itemId": "string", // Puede ser productId o supplyId
            "itemType": "string", // "product" | "supply"
            "itemName": "string",
            "quantity": "number"
        }
    ],
    "resultingProduct": { // El producto resultante
        "itemId": "string",
        "itemType": "string", 
        "itemName": "string",
        "quantity": "number"
    },
    "notes": "string",
    "createdAt": "timestamp"
}
```

(El resto de las colecciones permanece igual)
---

### 2.7. Listas de Precios (`pricelists`)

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

### 2.8. Convenios (`covenants`)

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
  "aiSplitPrompt": "string",
  "createdAt": "timestamp"
}
```

---

### 2.9. Clientes (`clients`)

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

### 2.10. Compras (`purchases`)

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
  "warehouseId": "string", // Almacén de destino del stock
  "items": [ // Puede incluir productos o insumos
    {
      "itemId": "string",
      "itemType": "string", // "product" | "supply"
      "itemName": "string",
      "quantity": "number",
      "unitCost": "number"
    }
  ],
  "total": "number",
  "notes": "string",
  "createdAt": "timestamp"
}
```


---


### 2.11. Recibos (`receipts`)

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

11. **Órdenes de Trabajo por Fecha:**
    - **Colección:** `work_orders`
    - **Campos:** `date` (descendente)

12. **Lotes de Producción por Fecha:**
    - **Colección:** `production_batches`
    - **Campos:** `createdAt` (descendente)

13. **Insumos por Nombre:**
    - **Colección:** `supplies`
    - **Campos:** `name` (ascendente)

```