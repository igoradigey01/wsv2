export interface ShopCategory {
  id: number;
  name: string;
  parentId?: number | null;
  children: ShopCategory[];
}

export interface ShopProductListItem {
  id: number;
  slug?: string | null;
  title: string;
  shortDescription?: string | null;
  price?: number | null;
  groupId?: number | null;
  group?: string | null;
  unit?: string | null;
  hasPhoto: boolean;
  photoUrl?: string | null;
}

export interface ShopPhoto {
  id?: number | null;
  url: string;
  alt?: string | null;
  isMain: boolean;
  sortOrder: number;
}

export interface ShopAttribute {
  name: string;
  value: string;
  sortOrder: number;
}

export interface ShopProduct {
  id: number;
  slug?: string | null;
  title: string;
  shortDescription?: string | null;
  fullDescription?: string | null;
  metaTitle?: string | null;
  metaDescription?: string | null;
  price?: number | null;
  groupId?: number | null;
  group?: string | null;
  unit?: string | null;
  inStock: boolean;
  stock: number;
  photos: ShopPhoto[];
  attributes: ShopAttribute[];
}

export interface CartValidationItem {
  productId: number;
  title?: string | null;
  slug?: string | null;
  price?: number | null;
  photoUrl?: string | null;
  available: boolean;
  stock?: number | null;
}
