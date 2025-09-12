
# Checklist de Implementación del Proyecto: PymeWise

Este documento sirve como una auditoría y hoja de ruta para el desarrollo de la aplicación SaaS "PymeWise". Se utiliza para rastrear el progreso, identificar tareas pendientes y gestionar riesgos.

---

## Fase 1: Arquitectura y Configuración Base

-   ✅ **Configuración de Next.js con App Router:** El proyecto está inicializado y sigue las mejores prácticas de Next.js 14+.
-   ✅ **Integración con Firebase (SDK v9+):** Se ha configurado el fichero `src/lib/firebase.ts` para la conexión.
-   ✅ **Estructura de Ficheros y Alias:** El proyecto está organizado con carpetas (`components`, `lib`, `hooks`, `app`) y alias de ruta (`@/*`).
-   ✅ **Estrategia Multi-empresa:** Definida en `firestore.md`. Se basa en el aislamiento de datos por `companyId` en las rutas de Firestore.
-   🔲 **Variables de Entorno:** Falta centralizar la configuración de Firebase en un fichero `.env.local` para mayor seguridad y flexibilidad entre entornos.
    -   **Acción:** Mover la configuración de `firebaseConfig` en `src/lib/firebase.ts` a variables de entorno (ej: `NEXT_PUBLIC_FIREBASE_API_KEY`).
-   ⚠️ **Gestión de la Empresa Activa:** Aún no se ha implementado un mecanismo para que el usuario seleccione con qué empresa quiere trabajar si pertenece a más de una.
    -   **Acción:** Crear un contexto (`CompanyProvider`) y un selector en la UI (ej: en el `AppHeader`) para gestionar la `activeCompanyId`.

## Fase 2: Modelo de Datos (Firestore)

-   ✅ **Definición del Modelo de Datos:** Se ha creado el fichero `firestore.md` con la estructura de las colecciones principales.
-   ✅ **Modelo para `users`:** Definido.
-   ✅ **Modelo para `companies`:** Definido.
-   ✅ **Modelo para `products`:** Definido e implementado.
-   ✅ **Modelo para `clients`:** Definido y parcialmente implementado.
-   🔲 **Modelos Pendientes:** Aún falta por detallar y/o implementar los esquemas para el resto de los módulos.
    -   **Acción:** Definir en `firestore.md` y luego implementar las interfaces/tipos para: `suppliers`, `quotes`, `purchases`, `sales`, `cash_entries`, `work_orders`, `accounting_entries`.
-   🔲 **Índices de Firestore:** Se han recomendado en `firestore.md`, pero deben ser creados en la consola de Firebase.
    -   **Acción:** Crear los índices compuestos en la consola de Firebase para optimizar las consultas complejas a medida que se implementen los módulos.

## Fase 3: Interfaz de Usuario y Experiencia (UI/UX)

-   ✅ **Setup de `shadcn/ui` y Tailwind CSS:** El sistema de diseño está configurado y funcionando.
-   ✅ **Layout Principal del Dashboard:** Creado con menú lateral (`AppSidebar`) y cabecera (`AppHeader`).
-   ✅ **Página de Dashboard (`/dashboard`):** Implementada con KPIs y gráficos de ejemplo.
-   ✅ **Módulo de Productos (UI):** CRUD completo implementado con formularios modales.
-   ✅ **Módulo de Clientes (UI):** CRUD parcial (falta conectar `update` y `delete` a la UI).
-   🔲 **Diseño de Páginas de Módulos Pendientes:** Falta crear las vistas para los módulos restantes.
    -   **Acción:** Diseñar y construir las páginas para `Proveedores`, `Ventas`, `Compras`, `Caja/Bancos`, etc., siguiendo el estilo ya establecido.
-   🔲 **Consistencia en Formularios y Tablas:** Estandarizar la gestión de estados (carga, vacío, error) en todos los módulos.
    -   **Acción:** Crear componentes genéricos reutilizables para tablas (`DataTable`) y formularios para acelerar el desarrollo de nuevos módulos.
-   ⚠️ **Adaptabilidad de Marca (Theming):** Aunque el diseño es minimalista, no hay un mecanismo para que cada empresa personalice colores o logos.
    -   **Acción:** Explorar la posibilidad de almacenar preferencias de tema en `companies/{companyId}/info` y cargarlas dinámicamente en `globals.css`.

## Fase 4: Seguridad y Autenticación

-   ✅ **Autenticación con Google:** Implementada usando `signInWithRedirect`.
-   ✅ **Protección de Rutas Privadas:** Realizada a través del `AuthProvider` y el `useAuth` hook.
-   🔲 **Reglas de Seguridad de Firestore:** No se han implementado reglas de seguridad robustas. Las reglas actuales probablemente son demasiado permisivas.
    -   **Acción CRÍTICA:** Escribir y desplegar `firestore.rules` que validen el acceso a los datos basándose en el rol del usuario y la `companyId` (obtenidos de Custom Claims).
-   🔲 **Gestión de Roles (Custom Claims):** La lógica de roles está definida teóricamente, pero no hay un backend (Cloud Function) para asignar los `Custom Claims` a los usuarios.
    -   **Acción:** Crear una Cloud Function (ej: `setUserRole`) que un `admin` pueda invocar para asignar roles a otros usuarios de su empresa.
-   🔲 **Flujo de Invitación de Usuarios:** No existe un mecanismo para que un admin invite a nuevos miembros a su empresa.
    -   **Acción:** Diseñar un flujo en la página de "Ajustes" donde un admin pueda enviar una invitación por email, la cual generará un enlace para unirse a la empresa con un rol específico.

## Fase 5: Módulos de Negocio

-   ✅ **Módulo de Productos/Servicios:** CRUD implementado.
-   🔲 **Módulo de Clientes:** CRUD pendiente de finalizar.
    -   **Acción:** Conectar los botones de editar y eliminar a las funciones correspondientes del hook `useClients`.
-   🔲 **Módulo de Ventas:** Pendiente.
    -   **Acción:** Crear el formulario de "Nueva Venta", que permita seleccionar un cliente, añadir productos/servicios del catálogo, calcular totales y guardar el registro en la colección `sales`.
-   🔲 **Módulo de Caja/Bancos:** Pendiente.
    -   **Acción:** Crear la interfaz para registrar ingresos y egresos manuales. Implementar una Cloud Function que genere un `cash_entry` automáticamente cada vez que se complete una venta o una compra.
-   🔲 **Módulos Restantes:** Proveedores, Presupuestos, Compras, Contabilidad, Órdenes de Trabajo.
    -   **Acción:** Abordar cada módulo progresivamente, siguiendo el patrón: 1. Modelo de datos -> 2. Hook de lógica -> 3. UI del componente.

## Fase 6: Escalabilidad y Funcionalidades Avanzadas

-   ✅ **Estrategias de Escalabilidad Definidas:** El documento `architecture.md` ya contiene una excelente hoja de ruta teórica.
-   🔲 **Exportación a PDF/Excel:** Pendiente.
    -   **Acción:** Implementar una Cloud Function con `Puppeteer` para generar PDFs de facturas/presupuestos a partir de una plantilla HTML. Para Excel, usar una librería como `xlsx` en el cliente para exportaciones simples.
-   🔲 **Pasarelas de Pago:** Pendiente.
    -   **Acción:** Integrar el SDK de MercadoPago, creando una Cloud Function `crearPreferenciaDePago` y un webhook para confirmar los pagos.
-   🔲 **Backups y Restauración:** Pendiente.
    -   **Acción:** Habilitar PITR (Point-in-Time Recovery) en la consola de Google Cloud para backups automáticos. Configurar un job programado para exportar la base de datos a Cloud Storage mensualmente.

---

## Riesgos Detectados y Mejoras Recomendadas

-   **Riesgo Alto (Seguridad):** La ausencia de reglas de seguridad en Firestore es el riesgo más grande en este momento. Un usuario malintencionado podría, teóricamente, acceder a datos de otras empresas. **Prioridad máxima.**
-   **Riesgo Medio (Deuda Técnica):** La lógica para obtener la `companyId` (`"demo-company-123"`) es un hardcodeo temporal. Si no se resuelve pronto, complicará el desarrollo de futuros módulos. **Prioridad alta.**
-   **Mejora (Developer Experience):** Crear componentes genéricos para las operaciones CRUD (ej: una `DataTable` reutilizable que gestione paginación, filtros, y acciones) aceleraría enormemente el desarrollo de los módulos restantes.
-   **Mejora (UX):** El sistema de notificaciones (`Toaster`) está implementado, pero se usa para todo. Sería ideal diferenciar entre notificaciones de éxito (transitorias) y errores críticos (que quizás requieran más atención del usuario).
