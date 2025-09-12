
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

Con esta base arquitectónica establecida, ¿cuál es el siguiente paso que quieres que implementemos? Sugiero empezar con el CRUD del módulo de **Artículos y Servicios**, ya que es una pieza central para casi todos los demás módulos.