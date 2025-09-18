# Arquitectura de la Aplicación "PymeWise"

Este documento describe la arquitectura global, las dependencias principales y el mapa modular de la aplicación SaaS "PymeWise".

## 1. Arquitectura Global

La aplicación sigue una arquitectura moderna basada en Jamstack y servicios en la nube, priorizando la escalabilidad, la seguridad y una excelente experiencia de usuario.

### Frontend (Capa de Presentación)

- **Framework**: Next.js 15 con App Router. Se aprovecha el renderizado en el servidor (SSR) y la generación de sitios estáticos (SSG) para un rendimiento óptimo y buen SEO.
- **Componentes**: React Server Components por defecto para reducir el JavaScript enviado al cliente. Los componentes interactivos usarán el decorador `"use client";`.
- **UI**: `shadcn/ui` sobre Tailwind CSS. Se utilizará un sistema de diseño consistente basado en componentes reutilizables y un fichero de tema (`globals.css`) para una personalización sencilla.
- **Estado Global**: Se gestionará a través de React Context y hooks para estados simples (como la sesión del usuario).

### Backend (Lógica de Negocio y Datos)

- **Plataforma**: Firebase (Backend-as-a-Service).
  - **Autenticación**: Firebase Authentication gestionará el registro, inicio de sesión y los roles de usuario a través de Custom Claims.
  - **Base de Datos**: Cloud Firestore en modo nativo. Se usará para toda la persistencia de datos, con una estructura multi-empresa.
  - **Almacenamiento**: Firebase Storage para guardar ficheros como logos de empresa, facturas en PDF o imágenes de productos.
  - **Lógica Avanzada**: Genkit se usará para funcionalidades de IA. La lógica crítica de negocio se centraliza en una **capa de servicios** (`src/services`) que opera sobre Firestore de forma transaccional.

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
  - **Estrategia:** Generación en el cliente mediante rutas de impresión dedicadas.
  - **Implementación:** Se han creado rutas específicas (`/print/...`) que renderizan plantillas HTML/CSS de los documentos. Al acceder a ellas, se invoca `window.print()`, permitiendo al usuario guardar el documento como PDF con un diseño profesional. Esta estrategia ya está **implementada**.

- **Excel (Listados, Reportes):**
  - **Estrategia:** Generación en el cliente para reportes pequeños, y en el servidor para grandes volúmenes.
  - **Implementación (Cliente):** Usar la librería `xlsx` o `exceljs`. Un botón "Exportar a Excel" en el frontend tomará los datos ya cargados en la tabla y generará el fichero `.xlsx` directamente en el navegador.
  - **Implementación (Servidor):** Para exportar miles de registros, una Cloud Function puede leer los datos de Firestore y usar `exceljs` para crear el fichero, guardarlo en Storage y notificar al usuario para que lo descargue.

### 4.3. Pasarelas de Pago (MercadoPago)

- **Estrategia:** Usar el SDK oficial de MercadoPago y separar la lógica de frontend y backend.
- **Implementación:**
  1.  **Cloud Function (backend):** Crear una función `https` llamada `crearPreferenciaDePago` que recibe los datos de la venta/presupuesto. Esta función se comunica de forma segura con la API de MercadoPago usando las credenciales privadas y crea una preferencia de pago. Devuelve un `preferenceId`.
  2.  **Frontend:** El cliente recibe el `preferenceId` y usa el SDK de frontend de MercadoPago para renderizar el botón de pago.
  3.  **Webhook (backend):** Configurar un endpoint (otra Cloud Function) que actúe como webhook para recibir notificaciones de MercadoPago sobre el estado del pago (`aprobado`, `rechazado`). Cuando el pago es aprobado, se actualiza el estado de la venta en Firestore y se registra el ingreso en la caja.

### 4.4. Notificaciones en Tiempo Real

- **Estrategia:** Usar los listeners de Firestore en el frontend para notificaciones en tiempo real.
- **Implementación (Realizada):**
  - Cuando se realiza una acción importante (ej. un cliente crea un pedido desde su portal), se crea un documento en la colección `companies/{companyId}/notifications`.
  - Un hook global (`useNotifications`) está suscrito a esta colección.
  - Al detectar un nuevo documento, el hook dispara una notificación "toast" y actualiza un panel de notificaciones en la cabecera de la aplicación, informando al usuario en tiempo real.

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

### 4.7. Arquitectura de Servicios y Cohesión del Sistema (Implementado)

Una de las mejoras arquitectónicas más importantes realizadas fue la refactorización de la lógica de negocio, que originalmente residía en los hooks de React, hacia una capa de servicios dedicada y cohesiva.

- **Ventajas Obtenidas:**
    - **Alta Cohesión:** Los servicios en `src/services` se encargan de la lógica de negocio; los hooks se encargan de la interacción con la UI y el estado local.
    - **Bajo Acoplamiento:** Los hooks ya no necesitan conocer los detalles de implementación de otros módulos.
    - **Reutilización y Consistencia:** La misma lógica de servicio es llamada desde diferentes partes de la aplicación.
    - **Facilidad de Pruebas:** Es posible escribir pruebas unitarias para cada función de servicio de forma aislada.
    - **Escalabilidad:** Mover la lógica a un backend dedicado (como Cloud Functions) en el futuro es ahora mucho más sencillo.

Esta refactorización ha sido una inversión clave en la calidad y el futuro del código de "PymeWise".

## 5. Próximos Pasos: Evolución a SaaS Completo

Para que PymeWise transicione de un estado Alfa a una aplicación SaaS 100% robusta, se han identificado las siguientes áreas críticas de desarrollo. Estas funcionalidades son esenciales para la gestión multi-inquilino, la seguridad y la monetización.

### 5.1. Seguridad Avanzada y Gestión de Equipos
- **Objetivo:** Permitir que los administradores de una empresa inviten a sus empleados y gestionen sus accesos.
- **Implementación:**
    1.  **Sistema de Invitaciones:** Crear una colección en Firestore para gestionar invitaciones por email, asociadas a una empresa y un rol.
    2.  **Interfaz de Gestión:** Desarrollar la UI en la página de "Ajustes" para que un `admin` pueda enviar invitaciones, ver miembros actuales, cambiar sus roles y eliminarlos.
    3.  **Flujo de Aceptación:** Cuando un nuevo usuario se registra con un email invitado, se le asignará automáticamente a la empresa y rol correspondientes.

### 5.2. Control de Acceso Basado en Roles (RBAC)
- **Objetivo:** Refinar la seguridad para que las acciones dentro de la aplicación estén restringidas según el rol del usuario (`admin`, `salesperson`, `accountant`, etc.).
- **Implementación:**
    1.  **Refuerzo de Firestore Rules:** Ampliar las reglas de seguridad para que no solo verifiquen la pertenencia a una empresa, sino también el rol del usuario para operaciones específicas (ej. `allow write` en `expenses` solo si el rol es `admin` o `accountant`).
    2.  **Lógica en el Frontend:** Ocultar o deshabilitar dinámicamente botones y enlaces en la interfaz de usuario basándose en el rol del usuario activo.

### 5.3. Suscripciones y Facturación (Billing)
- **Objetivo:** Implementar el modelo de negocio del SaaS, permitiendo a los usuarios suscribirse a planes de pago.
- **Implementación:**
    1.  **Modelo de Datos:** Diseñar colecciones en Firestore para gestionar `products` (los planes del SaaS, ej. Básico, Pro) y `subscriptions` (el estado de la suscripción de cada empresa).
    2.  **Pasarela de Pagos:** Integrar un proveedor como **Stripe** para gestionar el checkout, los pagos recurrentes y los webhooks.
    3.  **Middleware de Acceso:** Implementar una lógica central (posiblemente en un middleware de Next.js o en los hooks principales) que verifique el estado de la suscripción de la empresa activa. Si el pago ha fallado o la suscripción ha caducado, se restringirá el acceso a la aplicación o se mostrará una advertencia.

### Checklist de Desarrollo (Rumbo a SaaS 1.0)

-   [ ] **Seguridad Avanzada y Gestión de Equipos**
-   [ ] **Control de Acceso Basado en Roles (RBAC)**
-   [ ] **Suscripciones y Facturación (Billing)**
-   [ ] **Configuración Avanzada de la Empresa** (logo, moneda, impuestos, etc.)
