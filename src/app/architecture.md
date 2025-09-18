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
/companies/{companyId}            // Documento con datos de la empresa (nombre, logo, etc.)
  /clients/{clientId}          // Colección de clientes de esa empresa
  /products/{productId}        // Colección de productos y servicios
  /suppliers/{supplierId}     // ...
  /orders/{orderId}              // ...
  /purchases/{purchaseId}            // ...
  /invoices/{invoiceId} // Movimientos de caja/bancos
  /receipts/{receiptId}          // Asientos contables
  ...

/users/{userId}            // Datos de perfil del usuario (independiente de la empresa)
                                 // Contiene un mapa de roles por empresa. ej: {companyId1: 'admin', companyId2: 'salesperson'}
```

### Seguridad

- **Reglas de Firestore**: Serán la primera línea de defensa. Se definirán reglas que aseguren que un usuario solo pueda leer/escribir datos de la empresa (`companyId`) a la que pertenece y según su rol.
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
- **stripe**: Para la integración de pagos.

## 3. Arquitectura de Servicios y Cohesión del Sistema (Implementado)

Una de las mejoras arquitectónicas más importantes realizadas fue la refactorización de la lógica de negocio, que originalmente residía en los hooks de React, hacia una capa de servicios dedicada y cohesiva en `src/services`.

- **Ventajas Obtenidas:**
    - **Alta Cohesión:** Los servicios se encargan de la lógica de negocio; los hooks se encargan de la interacción con la UI y el estado local.
    - **Bajo Acoplamiento:** Los hooks ya no necesitan conocer los detalles de implementación de otros módulos.
    - **Reutilización y Consistencia:** La misma lógica de servicio es llamada desde diferentes partes de la aplicación, garantizando que las operaciones (como actualizar el stock, la tesorería y la cuenta corriente del cliente) se realicen siempre de la misma manera y de forma atómica.
    - **Facilidad de Pruebas:** Es posible escribir pruebas unitarias para cada función de servicio de forma aislada.
    - **Escalabilidad:** Mover la lógica a un backend dedicado (como Cloud Functions) en el futuro es ahora mucho más sencillo.

Esta refactorización ha sido una inversión clave en la calidad y el futuro del código de "PymeWise".

## 4. Evolución a SaaS Completo (Implementado)

Para que PymeWise transicionara a una aplicación SaaS robusta, se implementaron las siguientes áreas críticas de desarrollo.

### 4.1. Seguridad Avanzada y Gestión de Equipos
- **Objetivo Cumplido:** Permitir que los administradores de una empresa inviten a sus empleados y gestionen sus accesos.
- **Implementación Realizada:**
    1.  **Sistema de Invitaciones:** Se creó una colección en Firestore para gestionar invitaciones por email, asociadas a una empresa y un rol.
    2.  **Flujo de Aceptación:** Cuando un nuevo usuario se registra con un email invitado, se le asigna automáticamente a la empresa y rol correspondientes.
    3.  **Interfaz de Gestión:** Se desarrolló la UI en la página de "Ajustes" para que un `admin` pueda enviar invitaciones, ver miembros actuales, cambiar sus roles y eliminarlos.

### 4.2. Control de Acceso Basado en Roles (RBAC)
- **Objetivo Cumplido:** Refinar la seguridad para que las acciones dentro de la aplicación estén restringidas según el rol del usuario (`admin`, `salesperson`, `accountant`, etc.).
- **Implementación Realizada:**
    1.  **Refuerzo de Firestore Rules:** Se ampliaron las reglas de seguridad para que no solo verifiquen la pertenencia a una empresa, sino también el rol del usuario para operaciones específicas (ej. `allow write` en `expenses` solo si el rol es `admin` o `accountant`).
    2.  **Lógica en el Frontend:** Se implementó la lógica para ocultar o deshabilitar dinámicamente botones y secciones enteras de la interfaz de usuario basándose en el rol del usuario activo.

### 4.3. Suscripciones y Facturación (Billing)
- **Objetivo Cumplido:** Implementar el modelo de negocio del SaaS, permitiendo a los usuarios suscribirse a planes de pago.
- **Implementación Realizada:**
    1.  **Modelo de Datos:** Se diseñaron colecciones en Firestore para gestionar `products` (los planes del SaaS) y `subscriptions` (el estado de la suscripción de cada cliente de Stripe).
    2.  **Pasarela de Pagos (Stripe):** Se integró el ciclo completo, desde la creación de una sesión de checkout en el backend hasta la redirección del usuario.
    3.  **Webhook de Acceso:** Se implementó un webhook que escucha los eventos de Stripe y actualiza el estado de la suscripción en Firestore, garantizando que el acceso se otorgue o revoque automáticamente según el estado del pago.
