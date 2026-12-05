export type PublicTenant = {
  id: string;
  slug: string;
  name: string;
  logoKey: string | null;
  status: 'active' | 'suspended';
};
