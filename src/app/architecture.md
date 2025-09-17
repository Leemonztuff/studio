

# Arquitectura de la Aplicación "PymeWise"

Este documento describe la arquitectura global, las dependencias principales y el mapa modular de la aplicación SaaS "PymeWise".

## 1. Arquitectura Global

La aplicación sigue una arquitectura moderna basada en Jamstack y servicios en la nube, priorizando la escalabilidad, la seguridad y una excelente experiencia de usuario.

### Frontend (Capa de Presentación)

- **Framework**: Next.js 15 con App Router. Se aprovecha el renderizado en el servidor (SSR) y la generación de sitios estáticos (SSG) para un rendimiento óptimo y buen SEO.
- **Componentes**: React Server Components por defecto para reducir el JavaScript enviado al cliente. Los componentes interactivos usarán el decorador `"use client";`.
- **UI**: `shadcn/ui` sobre Tailwind CSS. Se utilizará un sistema de diseño consistente basado en componentes reutilizables y un fichero de tema (`globals.css`) para una personalización sencilla.
- **Estado Global**: Se gestionará a través de React Context y hooks para estados simples (como la sesión del usuario). Para estados más complejos, se podría evaluar `zustand` en el futuro.

### Backend (Lógica de Negocio y Datos)

- **Plataforma**: Firebase (Backend-as-a-Service).
  - **Autenticación**: Firebase Authentication gestionará el registro, inicio de sesión y los roles de usuario a través de Custom Claims.
  - **Base de Datos**: Cloud Firestore en modo nativo. Se usará para toda la persistencia de datos, con una estructura multi-empresa.
  - **Almacenamiento**: Firebase Storage para guardar ficheros como logos de empresa, facturas en PDF o imágenes de productos.
  - **Lógica Avanzada**: Genkit se usará para todas las funcionalidades de IA, como la generación de reportes o análisis predictivos. Lógica crítica de negocio (ej. contabilidad, facturación) se ejecutará en Cloud Functions for Firebase para mayor seguridad y rendimiento.

### Base de Datos (Firestore)

La estructura será NoSQL y estará diseñada para el modelo multi-empresa desde el inicio.

```
/empresas/{empresaId}            // Documento con datos de la empresa (nombre, logo, etc.)
  /clientes/{clienteId}          // Colección de clientes de esa empresa
  /productos/{productoId}        // Colección de productos y servicios
  /proveedores/{proveedorId}     // ...
  /ventas/{ventaId}              // ...
  /compras/{compraId}            // ...
  /transacciones/{transaccionId} // Movimientos de caja/bancos
  /asientos/{asientoId}          // Asientos contables
  ...

/usuarios/{usuarioId}            // Datos de perfil del usuario (independiente de la empresa)
                                 // Contiene un mapa de roles por empresa. ej: {empresaId1: 'admin', empresaId2: 'vendedor'}
```

### Seguridad

- **Reglas de Firestore**: Serán la primera línea de defensa. Se definirán reglas que aseguren que un usuario solo pueda leer/escribir datos de la empresa (`empresaId`) a la que pertenece y según su rol.
- **Middleware en Next.js**: Se usará para proteger rutas del frontend, redirigiendo a los usuarios no autenticados o sin los permisos necesarios.
- **Custom Claims (Firebase Auth)**: Los roles (admin, contador, etc.) se asignarán como metadata segura en el token de autenticación del usuario. El frontend y las reglas de seguridad leerán estos claims para autorizar acciones.

## 2. Dependencias Principales

- **Next.js**: Framework principal del frontend.
- **React**: Librería para construir la interfaz.
- **Firebase**: SDK para la integración con los servicios de Firebase.
- **tailwindcss**: Framework CSS para estilos.
- **shadcn/ui**: Colección de componentes UI pre-construidos y personalizables.
- **lucide-react**: Librería de iconos.
- **zod**: Para validación de esquemas y formularios.
- **react-hook-form**: Para la gestión de formularios.
- **genkit**: Para la integración con modelos de IA.

## 3. Mapa Modular

Los módulos se diseñan para ser interdependientes pero desacoplados.

```mermaid
graph TD
    subgraph Core
        Auth[Autenticación y Usuarios]
        Empresas[Gestión de Empresas]
    end

    subgraph Ventas
        Clientes --> VentasModule[Ventas]
        Productos --> VentasModule
        Presupuestos --> VentasModule
    end

    subgraph Compras
        Proveedores --> ComprasModule[Compras]
        Productos --> ComprasModule
    end

    subgraph Operaciones
        VentasModule --> CajaBancos[Caja y Bancos]
        ComprasModule --> CajaBancos
        VentasModule --> OrdenesTrabajo[Órdenes de Trabajo]
    end

    subgraph Contabilidad
        VentasModule --> ContabilidadModule[Contabilidad]
        ComprasModule --> ContabilidadModule
        CajaBancos --> ContabilidadModule
    end

    Auth --> Clientes[Clientes]
    Auth --> Proveedores[Proveedores]
    Auth --> Productos[Productos y Servicios]
    Auth --> Presupuestos

    style Core fill:#f9f,stroke:#333,stroke-width:2px
```

### Flujo de Relaciones:

1.  **Core**: El módulo de `Autenticación` es la base de todo. Un usuario se registra y puede crear o ser invitado a una `Empresa`.
2.  **Entidades Base**: `Clientes`, `Proveedores` y `Productos/Servicios` son las entidades fundamentales. Se pueden crear, leer, actualizar y eliminar (CRUD).
3.  **Flujo de Ventas**: Se crea un `Presupuesto` para un `Cliente` con ciertos `Productos`. Si se acepta, el `Presupuesto` se convierte en una `Venta`.
4.  **Flujo de Compras**: Se registra una `Compra` a un `Proveedor` de ciertos `Productos`.
5.  **Trazabilidad**:
    - Una `Venta` genera un movimiento en `Caja/Bancos` y afecta el stock de `Productos`.
    - Una `Compra` también genera un movimiento en `Caja/Bancos` y actualiza el stock.
    - Ambas operaciones (`Venta` y `Compra`) generan `Asientos Contables` en el módulo de `Contabilidad`.
6.  **Operaciones**: Una `Venta` de un servicio puede generar una `Orden de Trabajo` para su seguimiento.

Esta arquitectura modular nos permitirá desarrollar cada parte de forma independiente y conectarlas a medida que avanzamos en las fases del proyecto.

## 4. Escalabilidad y Futuro

Aquí se describen estrategias para futuras implementaciones y para garantizar que el sistema pueda crecer de manera sostenible.

### 4.1. Facturación Electrónica (Argentina - AFIP)

La integración con AFIP es compleja y sensible. La mejor estrategia es delegar esta complejidad a un proveedor especializado.

- **Estrategia:** Usar una API de terceros como **Facturante** o **Contagram para Developers**.
- **Implementación:**
  1.  **Cloud Function (backend):** Crear una función `https` llamada `generarFacturaElectronica`.
  2.  **Seguridad:** Esta función debe verificar el rol del usuario (`admin` o `accountant`) a través de su token de autenticación.
  3.  **Lógica:**
      - Recibe el `saleId` y `companyId`.
      - Lee los datos de la venta desde Firestore.
      - Construye el objeto requerido por la API del proveedor de facturación.
      - Llama a la API externa para generar el comprobante (Factura A, B, C, etc.).
      - Recibe la respuesta con el CAE (Código de Autorización Electrónico) y el PDF de la factura.
  4.  **Actualización:** Guarda el CAE, número de factura y la URL al PDF en el documento de la venta en Firestore.
  - **Ventajas:** No manejamos la comunicación directa con los web services de AFIP, certificados digitales, ni cambios legislativos. El proveedor se encarga de todo.

### 4.2. Exportación de Datos (PDF/Excel)

- **PDF (Comprobantes, Reportes):**
  - **Estrategia:** Generación en el servidor para mayor consistencia y control.
  - **Implementación:** Crear una Cloud Function que use **Puppeteer** (un navegador sin cabeza) para "imprimir" una página HTML con el diseño de la factura a un fichero PDF.
    1.  Diseñar una ruta privada en Next.js con el template de la factura (`/print/invoice/{saleId}`).
    2.  La Cloud Function (`generarPdfVenta`) recibe el `saleId`, se autentica en esa ruta y guarda el PDF resultante en Firebase Storage.
    3.  Se guarda el enlace al PDF en el documento de la venta.

- **Excel (Listados, Reportes):**
  - **Estrategia:** Generación en el cliente para reportes pequeños, y en el servidor para grandes volúmenes.
  - **Implementación (Cliente):** Usar la librería `xlsx` o `exceljs`. Un botón "Exportar a Excel" en el frontend tomará los datos ya cargados en la tabla y generará el fichero `.xlsx` directamente en el navegador.
  - **Implementación (Servidor):** Para exportar miles de registros, una Cloud Function puede leer los datos de Firestore y usar `exceljs` para crear el fichero, guardarlo en Storage y notificar al usuario para que lo descargue.

### 4.3. Pasarelas de Pago (MercadoPago)

- **Estrategia:** Usar el SDK oficial de MercadoPago y separar la lógica de frontend y backend.
- **Implementación:**
  1.  **Cloud Function (backend):** Crear una función `crearPreferenciaDePago` que recibe los datos de la venta/presupuesto. Esta función se comunica de forma segura con la API de MercadoPago usando las credenciales privadas y crea una preferencia de pago. Devuelve un `preferenceId`.
  2.  **Frontend:** El cliente recibe el `preferenceId` y usa el SDK de frontend de MercadoPago para renderizar el botón de pago.
  3.  **Webhook (backend):** Configurar un endpoint (otra Cloud Function) que actúe como webhook para recibir notificaciones de MercadoPago sobre el estado del pago (`aprobado`, `rechazado`). Cuando el pago es aprobado, se actualiza el estado de la venta en Firestore y se registra el ingreso en la caja.

### 4.4. Notificaciones en Tiempo Real

Firebase es ideal para esto.

- **Estrategia:** Usar los listeners de Firestore en el frontend y Cloud Functions en el backend.
- **Implementación:**
  - **Ejemplo (Presupuesto Aprobado):** Cuando un cliente aprueba un presupuesto desde su portal, una Cloud Function se dispara.
  - Esta función puede crear un documento en una colección `companies/{companyId}/notifications`.
  - El frontend del usuario (vendedor/admin) tendrá un listener de `onSnapshot` en esa colección, mostrando una notificación (`Toast`) en tiempo real cuando llega un nuevo documento.

### 4.5. Backup y Restauración

- **Estrategia:** Usar las herramientas nativas de Google Cloud.
- **Implementación:**
  1.  **Backups Automáticos:** Desde la consola de Google Cloud (en la sección de Firestore), se pueden habilitar backups automáticos diarios (Point-in-Time Recovery - PITR) que guardan el estado de la base de datos hasta por 7 días.
  2.  **Exports Manuales/Programados:** Se pueden configurar trabajos programados (Cloud Scheduler + Cloud Functions) para exportar toda la base de datos o colecciones específicas a un bucket de Google Cloud Storage en un formato legible. Esto es crucial para la portabilidad de los datos y para cumplir con normativas.
  3.  **Restauración:** La restauración desde PITR es directa desde la consola. Para restaurar desde un export, se necesita un script (usando el SDK de Admin) que lea los ficheros y los re-importe a Firestore.

### 4.6. Transición a Arquitectura Híbrida (Firestore + PostgreSQL)

Eventualmente, la complejidad del negocio (especialmente en contabilidad o analítica avanzada) puede superar las capacidades de consulta de Firestore. Una migración a una arquitectura híbrida es una excelente estrategia a largo plazo.

#### 4.6.1. Estrategia de Migración Progresiva

La clave es una migración gradual, no un "big bang".

1.  **Fase 1 (Coexistencia):**
    -   **Identificar el Módulo:** Empezar por el módulo más complejo o que más se beneficiaría de SQL, como **Contabilidad**.
    -   **Crear API en Next.js:** Usar las API Routes de Next.js para crear endpoints (ej: `/api/accounting/reports`).
    -   **Conectar a PostgreSQL:** Estos endpoints usarían un ORM como **Prisma** para conectarse a una base de datos PostgreSQL.
    -   **Sincronización:** Una Cloud Function se puede disparar con cada nueva venta en Firestore (`onWrite`) y replicar los datos relevantes en las tablas de PostgreSQL de forma estructurada para facilitar las consultas contables.
    -   **El resto de la aplicación (CRUDs simples) sigue usando Firestore directamente.**

2.  **Fase 2 (Migración Gradual):**
    -   A medida que se necesite, más lógica de negocio se puede mover de Cloud Functions a las API Routes de Next.js.
    -   Otros módulos pueden ser migrados a PostgreSQL si sus requerimientos de consulta se vuelven muy complejos.

#### 4.6.2. Opción A: Google Cloud SQL (Recomendado)

- **Descripción:** Es el servicio de bases de datos relacionales totalmente gestionado de Google Cloud. Ofrece PostgreSQL, MySQL y SQL Server.
- **Ventajas:**
    - **Integración Nativa:** Se integra perfectamente con el resto de nuestro ecosistema (Firebase Auth, Cloud Functions, App Hosting). La gestión de permisos (IAM) es centralizada y segura.
    - **Facturación Unificada:** Todo se factura bajo la misma cuenta de Google Cloud.
    - **Seguridad y Conectividad:** La conexión desde Next.js (en App Hosting) o Cloud Functions a Cloud SQL es segura y optimizada, utilizando conectores internos o el Cloud SQL Auth Proxy sin necesidad de exponer la base de datos a internet.
- **Implementación:**
    - Se provisiona una instancia de PostgreSQL en Cloud SQL.
    - La aplicación Next.js se conecta usando las credenciales de servicio adecuadas a través de una conexión segura.
    - El ORM (Prisma) se configura para apuntar a la instancia de Cloud SQL.

#### 4.6.3. Opción B: Supabase (Alternativa viable)

- **Descripción:** Supabase es una plataforma open-source que se posiciona como una alternativa a Firebase, proveyendo una base de datos PostgreSQL, autenticación, almacenamiento y APIs auto-generadas.
- **Ventajas:**
    - **Excelente DX:** La experiencia de desarrollo es fantástica. Empezar es muy rápido.
    - **APIs automáticas:** Genera automáticamente una API RESTful y GraphQL sobre tu esquema de base de datos, lo que puede acelerar el desarrollo.
- **Contras:**
    - **Ecosistema Separado:** Introduce un segundo proveedor de backend. Esto implica gestionar dos sistemas de autenticación (Firebase Auth y Supabase Auth), dos sistemas de facturación y dos conjuntos de reglas de seguridad.
    - **Complejidad de Integración:** Si bien es posible sincronizar usuarios entre Firebase y Supabase (ej. con Triggers), añade una capa de complejidad y un punto de fallo potencial. Si solo necesitamos la base de datos, estamos introduciendo un ecosistema completo que compite con el que ya tenemos.
- **Conclusión:** Supabase es una herramienta increíble, especialmente si se elige desde el inicio del proyecto. Para nuestro caso, donde ya tenemos una fuerte inversión en el ecosistema de Firebase, **Google Cloud SQL ofrece una integración más limpia y coherente a largo plazo.**

### 4.7. Cohesión y Refactorización de la Lógica de Negocio

A medida que una aplicación crece, es crucial mantener una alta cohesión (cada módulo hace una sola cosa bien) y un bajo acoplamiento (los módulos son independientes entre sí).

#### Punto de Dolor Principal: Lógica de Negocio en los Hooks de React

Actualmente, gran parte de la lógica de negocio compleja (ej. afectar el stock, actualizar saldos de clientes, crear movimientos de caja) reside dentro de los hooks de React (`useOrders`, `useInvoices`, etc.).

- **Síntomas:**
  - Los hooks se vuelven muy grandes y difíciles de leer.
  - La misma lógica de negocio se puede llegar a repetir o invocar desde distintos hooks (ej. la lógica de stock).
  - Es difícil probar la lógica de negocio de forma aislada, ya que está atada al ciclo de vida de React.
  - Los hooks están fuertemente acoplados. `useInvoices` necesita saber detalles de `Orders` para poder facturar, aumentando la complejidad.

#### Solución Propuesta: Creación de una Capa de Servicios

La solución profesional es refactorizar esta lógica a una **capa de servicios** dedicada.

1.  **Crear un Directorio de Servicios (`src/services`):**
    -   Crearíamos archivos como `orderService.ts`, `invoiceService.ts`, `inventoryService.ts`.

2.  **Centralizar la Lógica de Negocio:**
    -   Toda la lógica que involucra múltiples colecciones de Firestore (`runTransaction`) se movería a funciones dentro de estos servicios.
    -   **Ejemplo:** `inventoryService.ts` tendría funciones como `commitStock(transaction, items, warehouseId)` y `releaseCommitedStock(transaction, items, warehouseId)`.
    -   **Ejemplo:** `orderService.ts` tendría una función `createOrder(orderData)` que internamente llama a `inventoryService.commitStock`.

3.  **Simplificar los Hooks de React:**
    -   Los hooks (`useOrders`, `useInvoices`) volverían a su propósito principal: obtener datos de Firestore para la UI y llamar a los servicios para ejecutar acciones.
    -   El código del hook se reduciría drásticamente, volviéndose más legible. Por ejemplo, `addOrder` en `useOrders` simplemente llamaría a `orderService.createOrder(data)`.

- **Ventajas de esta Arquitectura:**
    - **Alta Cohesión:** Los servicios se encargan de la lógica de negocio, los hooks se encargan de la interacción con la UI.
    - **Bajo Acoplamiento:** Los hooks ya no necesitan conocerse entre sí. Solo llaman al servicio apropiado.
    - **Reutilización:** La misma función `inventoryService.commitStock` podría ser llamada desde el `orderService` o desde cualquier otra parte del sistema que necesite comprometer stock, sin duplicar código.
    - **Facilidad de Pruebas:** Se pueden escribir pruebas unitarias para cada función de servicio de forma aislada.
    - **Escalabilidad:** Si en el futuro decidimos mover esta lógica a Cloud Functions, el trabajo será mucho más fácil, ya que la lógica ya está centralizada y no está atada a React.

Este refactor es una inversión en la calidad y el futuro del código de "PymeWise".


Estas son estrategias robustas y probadas en la industria para asegurar que "PymeWise" no solo tenga un gran comienzo, sino también un futuro brillante y escalable.

¿Qué te parece esta hoja de ruta? Podemos empezar a implementar la funcionalidad de **exportar a PDF** el detalle de un producto como un primer paso práctico.
