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
  - covenants (colección)
  - pricelists (colección)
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
  "price": "number", // Precio de venta (general/base)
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

- **Optimización:** El campo `type` para filtrar rápidamente entre productos y servicios. `status` para archivado lógico. El campo `price` aquí actúa como el precio base o "de lista".

---

### 2.4. Listas de Precios (`pricelists`)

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

### 2.5. Convenios (`covenants`)

Acuerdos comerciales que se asignan a los clientes y que pueden estar ligados a una lista de precios. Contiene las reglas de negocio específicas.

- **Colección:** `companies/{companyId}/covenants`
- **Documento:** `{covenantId}`

#### Esquema JSON (`covenants/{covenantId}`)
```json
{
  "name": "string",
  "description": "string",
  "pricelistId": "string",
  "applyTax": "boolean",
  "taxRate": "number",
  "discountPercentage": "number",
  "promoBuyQuantity": "number",
  "promoGetQuantity": "number",
  "hasFreeShipping": "boolean",
  "freeShippingThreshold": "number",
  "createdAt": "timestamp"
}
```
- **Campos Clave:**
  - `pricelistId`: Vincula este convenio a una lista de precios específica.
  - `applyTax`: Si es `false`, las transacciones bajo este convenio no calculan IVA.
  - `taxRate`: Porcentaje de IVA a aplicar (ej: `0.21`).
  - `discountPercentage`: Descuento a aplicar sobre el subtotal (ej: `10` para un 10%).
  - `promoBuyQuantity`: Cantidad de unidades a comprar para activar la promo N+M.
  - `promoGetQuantity`: Cantidad de unidades de regalo en la promo N+M.
  - `hasFreeShipping`: Habilita el envío gratuito.
  - `freeShippingThreshold`: Cantidad de unidades totales a partir de la cual se activa el envío gratis.


---

### 2.6. Clientes (`clients`)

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
  "covenantId": "string", // ID del convenio asignado
  "createdAt": "timestamp",
  "totalSpent": "number", // Denormalizado para reportes rápidos
  "lastPurchaseDate": "timestamp" // Denormalizado
}
```

- **Optimización y Denormalización:**
  - `covenantId`: Vincula al cliente con su acuerdo comercial, lo que permite determinar qué lista de precios y reglas de negocio usar.
  - `totalSpent`: Se actualiza con `increment()` de Firestore cada vez que una venta se completa.
  - `lastPurchaseDate`: Se actualiza con la fecha de la venta cada vez que una venta se completa.

---

### 2.7. ... (Resto de las colecciones como `suppliers`, `invoices`, etc., continúan aquí sin cambios)

(Se omite el resto del fichero por brevedad, ya que las demás colecciones no cambian en esta fase)

---

## 3. Definición de Índices

Para que las consultas complejas y el ordenamiento sean eficientes, se necesitarán los siguientes índices compuestos en Firestore.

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
