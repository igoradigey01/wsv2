import type { Route } from '@angular/router';

export const appRoutes: Route[] = [
  {
    path: '',
    loadComponent: () =>
      import('./catalog/catalog-page.component').then((m) => m.CatalogPageComponent),
  },
  {
    path: 'catalog/:groupId',
    loadComponent: () =>
      import('./catalog/category-page.component').then((m) => m.CategoryPageComponent),
  },
  {
    path: 'product/:slug',
    loadComponent: () =>
      import('./product/product-page.component').then((m) => m.ProductPageComponent),
  },
  {
    path: 'search',
    loadComponent: () =>
      import('./catalog/search-page.component').then((m) => m.SearchPageComponent),
  },
  {
    path: 'cart',
    loadComponent: () =>
      import('./cart/cart-page.component').then((m) => m.CartPageComponent),
  },
  {
    path: '**',
    loadComponent: () =>
      import('./shared/not-found.component').then((m) => m.NotFoundComponent),
  },
];
