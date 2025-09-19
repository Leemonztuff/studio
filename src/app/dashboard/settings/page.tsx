

"use client";

import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { UserPlus, Building, KeyRound, AlertTriangle, Loader2, CreditCard, MoreHorizontal, Trash2, Palette, Sun, Moon, Laptop } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuPortal,
} from "@/components/ui/dropdown-menu";
import { useCompany, CompanyUpdateInput, UserRole } from "@/hooks/use-company";
import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import { InviteMemberForm, InviteMemberFormValues } from "./invite-member-form";
import { useTeamMembers, TeamMember } from "@/hooks/use-team-members";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { createCheckoutSession } from "@/ai/flows/create-checkout-session";
import { useAuth } from "@/hooks/use-auth";
import { loadStripe } from '@stripe/stripe-js';
import { useTheme } from "next-themes";
import { Label } from "@/components/ui/label";


const companyProfileSchema = z.object({
    name: z.string().min(2, "El nombre de la empresa es obligatorio."),
    taxId: z.string().optional(),
    iibb: z.string().optional(),
    activityStartDate: z.string().optional(),
    address: z.string().optional(),
    phone: z.string().optional(),
    email: z.string().email({ message: "Debe ser un email válido." }).optional().or(z.literal('')),
});
type CompanyProfileValues = z.infer<typeof companyProfileSchema>;

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!);


export default function SettingsPage() {
  const { user } = useAuth();
  const { activeCompany, activeRole, resetCompanyData, inviteMember, updateCompanyInfo, subscription, isAdmin, updateMemberRole, removeMember, createStripeCustomer } = useCompany();
  const { teamMembers, loading: loadingMembers } = useTeamMembers();
  const { setTheme } = useTheme();
  const [isResetting, setIsResetting] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const { toast } = useToast();

  const form = useForm<CompanyProfileValues>({
      resolver: zodResolver(companyProfileSchema),
      defaultValues: {
          name: activeCompany?.name || "",
          taxId: activeCompany?.taxId || "",
          address: activeCompany?.address || "",
          phone: activeCompany?.phone || "",
          email: activeCompany?.email || "",
          iibb: activeCompany?.iibb || "",
          activityStartDate: activeCompany?.activityStartDate || "",
      }
  });
  
  useEffect(() => {
    if (activeCompany) {
      form.reset({
        name: activeCompany.name || "",
        taxId: activeCompany.taxId || "",
        address: activeCompany.address || "",
        phone: activeCompany.phone || "",
        email: activeCompany.email || "",
        iibb: activeCompany.iibb || "",
        activityStartDate: activeCompany.activityStartDate || "",
      });
    }
  }, [activeCompany, form]);


  const handleReset = async () => {
    setIsResetting(true);
    const { error } = await resetCompanyData();
    if (error) {
      toast({
        title: "Error al resetear",
        description: "No se pudieron borrar los datos de la empresa.",
        variant: "destructive",
      });
    } else {
      toast({
        title: "¡Empresa Reseteada!",
        description: "Todos los datos transaccionales han sido eliminados.",
      });
    }
    setIsResetting(false);
  }

  const handleInviteSubmit = async (values: InviteMemberFormValues) => {
    const { error } = await inviteMember(values.email, values.role);
    if(error){
        toast({
            title: "Error al invitar",
            description: "No se pudo enviar la invitación. Intenta de nuevo.",
            variant: "destructive"
        });
    } else {
        toast({
            title: "¡Invitación Enviada!",
            description: `Se ha enviado una invitación a ${values.email}.`
        });
        setIsInviteDialogOpen(false);
    }
  }
  
  const handleProfileSubmit = async (values: CompanyProfileValues) => {
    setIsSavingProfile(true);
    const { error } = await updateCompanyInfo(values);
     if (error) {
      toast({
        title: "Error al guardar",
        description: "No se pudieron guardar los cambios.",
        variant: "destructive",
      });
    } else {
      toast({
        title: "¡Perfil Guardado!",
        description: "La información de tu empresa ha sido actualizada.",
      });
    }
    setIsSavingProfile(false);
  }

  const handleUpdateRole = async (memberId: string, newRole: UserRole) => {
    const { error } = await updateMemberRole(memberId, newRole);
    if (error) {
      toast({ title: "Error", description: "No se pudo cambiar el rol del miembro.", variant: "destructive" });
    } else {
      toast({ title: "Rol Actualizado", description: "El rol del miembro ha sido modificado." });
    }
  };

  const handleRemoveMember = async (member: TeamMember) => {
    const { error } = await removeMember(member.uid);
    if (error) {
      toast({ title: "Error", description: error, variant: "destructive" });
    } else {
      toast({ title: "Miembro Eliminado", description: `${member.displayName} ha sido eliminado de la empresa.` });
    }
  };

  const handleManageSubscription = async () => {
    if (!user || !activeCompany) return;
    setIsSubscribing(true);

    try {
        const testPriceId = 'price_1PcvC3Rxp7Bv9A3d3vO5a0w7'; // Replace with your actual Price ID

        let userStripeId = user.stripeId;
        if (!userStripeId) {
            const newStripeId = await createStripeCustomer();
            if (!newStripeId) {
                throw new Error("No se pudo crear el cliente en la pasarela de pagos.");
            }
            userStripeId = newStripeId;
        }

        const { sessionId } = await createCheckoutSession({
            priceId: testPriceId,
            userStripeId: userStripeId,
            userUid: user.uid,
            companyId: activeCompany.id,
        });

        const stripe = await stripePromise;
        if (!stripe) {
            throw new Error("Stripe.js no se ha cargado.");
        }
        
        const { error } = await stripe.redirectToCheckout({ sessionId });
        if (error) {
            toast({ title: "Error de Redirección", description: error.message, variant: "destructive"});
        }

    } catch(err: any) {
        console.error("Subscription error:", err);
        toast({ title: "Error de Suscripción", description: err.message || "No se pudo iniciar el proceso de pago.", variant: "destructive"});
    } finally {
        setIsSubscribing(false);
    }
  }

  const getRoleBadge = (role: string) => {
    const lowerCaseRole = role.toLowerCase();
    let variant: "default" | "secondary" | "outline" = "secondary";
    if (lowerCaseRole === 'admin') variant = 'default';
    if (lowerCaseRole === 'operator') variant = 'outline';
    
    return <Badge variant={variant} className="capitalize">{role}</Badge>
  }

  const availableRoles: UserRole[] = ["admin", "salesperson", "operator", "accountant"];
  
  const renderProfileContent = () => {
    if (isAdmin) {
      return (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleProfileSubmit)}>
            <CardContent className="space-y-4">
               <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nombre de la Empresa</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="taxId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ID Fiscal (CUIT)</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                 <FormField
                  control={form.control}
                  name="iibb"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>N° Ingresos Brutos</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                 <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email de Contacto</FormLabel>
                      <FormControl>
                        <Input type="email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                 <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Teléfono</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
               <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Dirección</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="activityStartDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Inicio de Actividades</FormLabel>
                      <FormControl>
                        <Input placeholder="dd/mm/aaaa" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
               </div>
            </CardContent>
            <CardFooter>
              <Button type="submit" disabled={!isAdmin || isSavingProfile}>
                {isSavingProfile && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                {isSavingProfile ? "Guardando..." : "Guardar Cambios"}
              </Button>
            </CardFooter>
          </form>
        </Form>
      );
    }

    return (
      <CardContent className="space-y-4">
        <div>
          <FormLabel>Nombre de la Empresa</FormLabel>
          <p className="text-sm mt-1 text-muted-foreground">{activeCompany?.name || '-'}</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <FormLabel>ID Fiscal (CUIT)</FormLabel>
            <p className="text-sm mt-1 text-muted-foreground">{activeCompany?.taxId || '-'}</p>
          </div>
           <div>
            <FormLabel>N° Ingresos Brutos</FormLabel>
            <p className="text-sm mt-1 text-muted-foreground">{activeCompany?.iibb || '-'}</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
           <div>
            <FormLabel>Email de Contacto</FormLabel>
            <p className="text-sm mt-1 text-muted-foreground">{activeCompany?.email || '-'}</p>
          </div>
          <div>
            <FormLabel>Teléfono</FormLabel>
            <p className="text-sm mt-1 text-muted-foreground">{activeCompany?.phone || '-'}</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <FormLabel>Dirección</FormLabel>
            <p className="text-sm mt-1 text-muted-foreground">{activeCompany?.address || '-'}</p>
          </div>
          <div>
            <FormLabel>Inicio de Actividades</FormLabel>
            <p className="text-sm mt-1 text-muted-foreground">{activeCompany?.activityStartDate || '-'}</p>
          </div>
        </div>
      </CardContent>
    );
  };


  return (
    <>
      <div className="flex-1 space-y-6">
        <div>
          <h2 className="text-3xl font-bold tracking-tight font-headline">Ajustes</h2>
          <p className="text-muted-foreground">Gestiona la configuración de tu empresa, el equipo y la facturación.</p>
        </div>
        <Separator />

        <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <Building className="h-6 w-6"/>
                <CardTitle className="font-headline">Perfil de la Empresa</CardTitle>
              </div>
              <CardDescription>Actualiza la información de tu empresa.</CardDescription>
            </CardHeader>
            {renderProfileContent()}
        </Card>

        <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <Palette className="h-6 w-6"/>
                <CardTitle className="font-headline">Apariencia</CardTitle>
              </div>
              <CardDescription>Personaliza la apariencia de la aplicación.</CardDescription>
            </CardHeader>
            <CardContent>
                 <div className="space-y-2">
                    <Label>Tema</Label>
                    <div className="flex gap-2">
                        <Button variant="outline" onClick={() => setTheme('light')}>
                            <Sun className="mr-2 h-4 w-4" />
                            Claro
                        </Button>
                        <Button variant="outline" onClick={() => setTheme('dark')}>
                            <Moon className="mr-2 h-4 w-4" />
                            Oscuro
                        </Button>
                        <Button variant="outline" onClick={() => setTheme('system')}>
                            <Laptop className="mr-2 h-4 w-4" />
                            Sistema
                        </Button>
                    </div>
                </div>
            </CardContent>
        </Card>

        {isAdmin && (
          <>
            <Card>
                <CardHeader>
                    <div className="flex items-center gap-3">
                        <CreditCard className="h-6 w-6"/>
                        <CardTitle className="font-headline">Plan y Facturación</CardTitle>
                    </div>
                    <CardDescription>Gestiona tu suscripción y ve tus facturas.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <p className="text-sm">
                          {subscription ? `Estás en el plan Pro. Tu suscripción se renueva el ${subscription.current_period_end.toDate().toLocaleDateString()}.` : `Actualmente estás en el Plan Gratuito.`}
                        </p>
                        <Button onClick={handleManageSubscription} disabled={isSubscribing}>
                           {isSubscribing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                           {isSubscribing ? 'Procesando...' : subscription ? 'Administrar Suscripción' : 'Pasar a Pro'}
                        </Button>
                    </div>
                </CardContent>
            </Card>
            
            <Card>
                <CardHeader>
                <div className="flex items-center gap-3">
                    <UserPlus className="h-6 w-6"/>
                    <CardTitle className="font-headline">Miembros del Equipo</CardTitle>
                </div>
                <CardDescription>Invita y gestiona los roles de los miembros de tu equipo.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex justify-end mb-4">
                        <Button onClick={() => setIsInviteDialogOpen(true)}>
                            <UserPlus className="mr-2 h-4 w-4" /> Invitar Miembro
                        </Button>
                    </div>
                <Table>
                    <TableHeader>
                    <TableRow>
                        <TableHead>Nombre</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Rol</TableHead>
                        <TableHead className="text-right">
                          <span className="sr-only">Acciones</span>
                        </TableHead>
                    </TableRow>
                    </TableHeader>
                    <TableBody>
                    {loadingMembers ? (
                        Array.from({length: 2}).map((_, i) => (
                            <TableRow key={i}>
                                <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                                <TableCell><Skeleton className="h-5 w-40" /></TableCell>
                                <TableCell><Skeleton className="h-6 w-20" /></TableCell>
                                <TableCell><Skeleton className="h-8 w-16" /></TableCell>
                            </TableRow>
                        ))
                    ) : (
                        teamMembers.map((member) => (
                        <TableRow key={member.uid}>
                            <TableCell className="font-medium">{member.displayName}</TableCell>
                            <TableCell>{member.email}</TableCell>
                            <TableCell>
                                {getRoleBadge(member.role)}
                            </TableCell>
                            <TableCell className="text-right">
                                {user?.uid !== member.uid && (
                                   <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button size="icon" variant="ghost">
                                        <MoreHorizontal className="h-4 w-4" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent>
                                        <DropdownMenuSub>
                                            <DropdownMenuSubTrigger>Cambiar Rol</DropdownMenuSubTrigger>
                                            <DropdownMenuPortal>
                                                <DropdownMenuSubContent>
                                                {availableRoles.map((role) => (
                                                    <DropdownMenuItem
                                                    key={role}
                                                    disabled={role === member.role}
                                                    onClick={() => handleUpdateRole(member.uid, role)}
                                                    className="capitalize"
                                                    >
                                                    {role}
                                                    </DropdownMenuItem>
                                                ))}
                                                </DropdownMenuSubContent>
                                            </DropdownMenuPortal>
                                        </DropdownMenuSub>
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                 <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive">
                                                    <Trash2 className="mr-2 h-4 w-4" />
                                                    Eliminar
                                                </DropdownMenuItem>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                                <AlertDialogHeader>
                                                    <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
                                                    <AlertDialogDescription>
                                                        Esta acción es irreversible. Se revocará el acceso de {member.displayName} a esta empresa.
                                                    </AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                    <AlertDialogAction onClick={() => handleRemoveMember(member)} className="bg-destructive hover:bg-destructive/90">
                                                        Sí, eliminar
                                                    </AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>

                                    </DropdownMenuContent>
                                    </DropdownMenu>
                                )}
                            </TableCell>
                        </TableRow>
                        ))
                    )}
                    </TableBody>
                </Table>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                <div className="flex items-center gap-3">
                    <KeyRound className="h-6 w-6"/>
                    <CardTitle className="font-headline">Roles y Permisos</CardTitle>
                </div>
                <CardDescription>Define qué puede hacer cada rol dentro de la aplicación.</CardDescription>
                </CardHeader>
                <CardContent>
                    <p className="text-sm text-muted-foreground">
                        Próximamente: Podrás definir roles personalizados y asignar permisos específicos para cada acción.
                    </p>
                </CardContent>
            </Card>
            
            <Card className="border-destructive">
                <CardHeader>
                    <div className="flex items-center gap-3 text-destructive">
                        <AlertTriangle className="h-6 w-6"/>
                        <CardTitle className="font-headline">Zona de Peligro</CardTitle>
                    </div>
                </CardHeader>
                <CardContent>
                    <p className="text-sm text-muted-foreground mb-4">
                        Estas acciones son irreversibles. Por favor, asegúrate de que sabes lo que estás haciendo.
                    </p>
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="destructive">Resetear Datos de la Empresa</Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                            <AlertDialogTitle>¿Estás absolutamente seguro?</AlertDialogTitle>
                            <AlertDialogDescription>
                                Esta acción no se puede deshacer. Se borrarán permanentemente todos los datos de la empresa activa, incluyendo clientes, productos, ventas, compras y cualquier otro registro. La configuración de tu empresa se mantendrá.
                            </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction onClick={handleReset} disabled={isResetting}>
                                {isResetting ? "Reseteando..." : "Sí, entiendo las consecuencias, borrar todo"}
                            </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </CardContent>
            </Card>
          </>
        )}
      </div>

       <Dialog open={isInviteDialogOpen} onOpenChange={setIsInviteDialogOpen}>
          <DialogContent className="sm:max-w-md">
              <DialogHeader>
                  <DialogTitle className="font-headline">Invitar Nuevo Miembro</DialogTitle>
                  <DialogDescription>
                      Ingresa el email y asigna un rol al nuevo miembro para tu empresa.
                  </DialogDescription>
              </DialogHeader>
              <InviteMemberForm onSubmit={handleInviteSubmit} />
          </DialogContent>
      </Dialog>
    </>
  );
}
    
    
