export type Branch = { id: number; name: string; code: string; city?: string };
export type Child = { id: number; user_id: number; name: string; admission_no: string; section: string | null };

export type User = {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: string;
  role_display: string;
  phone: string;
  whatsapp: string;
  address: string;
  city: string;
  name_arabic: string;
  photo: string | null;
  must_change_password: boolean;
  is_staff_member: boolean;
  is_superuser: boolean;
  is_super_admin: boolean;
  branch: Branch | null;
  branches?: Branch[];
  student?: { id: number; admission_no: string; section: string | null; section_id: number | null } | null;
  employee?: { id: number; employee_no: string; designation: string } | null;
  children?: Child[];
};

/** A module the super admin has switched on for the app and the user's role may use. */
export type AppModule = {
  key: string;
  label: string;
  group: string;
  icon: string;
  links: string[];
  resource: string | null;
};
