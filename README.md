# NovaSavdo

Build a complete, modern, responsive universal e-commerce store called NOVA (Nova Savdo), inspired by Uzum Market, using the attached logo and following the detailed specification in the attachment:

## Technology
- React + TypeScript
- Tailwind CSS
- React Router
- Lucide icons
- Prepare for Supabase integration.

## Business model
- Single-store online shop.
- No online payments.
- Customers submit orders using their name and phone number.
- Store administrators contact customers by phone.

## 1. Initial categories
Create these 7 initial categories:
1. Мужские товары
2. Женские товары
3. Для дома
4. Для детей
5. Аксессуары для техники
6. Аксессуары для мужчин
7. Развлечения
Categories must NOT be hardcoded permanently. Prepare unlimited dynamic categories and nested subcategories managed through the admin panel.

## 2. Design
- Modern marketplace UI (use the attached Nova Savdo logo and brand colors).
- White background, clean typography.
- Professional product cards.
- Responsive desktop and mobile layouts.
- Russian default language (with UZS currency).
- Prepare Uzbek and English localization.

## 3. Header
- NOVA logo.
- Catalog menu.
- Search bar.
- Favorites.
- Shopping cart.
- Customer account.

## 4. Homepage
- Hero banners.
- Category grid.
- Promotional banners.
- Discounted products.
- Popular products.
- New arrivals.
- Recommended products.
- Product carousels.
- Dynamic Homepage Builder architecture (widget types: hero banner, promo banner, flash sale, discounted, popular, new arrivals, featured, category grid/carousel, countdown, info banner).

## 5. Search engine
- Live search & autocomplete with product images and prices.
- Search history & popular searches.
- Search results page with filters (price, brand, category, size, color, availability) and sorting.
- Search by name, SKU/article, barcode, brand, category, description.

## 6. Products
- Product cards with image, name, SKU, price, old price, discount badge, availability, favorite toggle, add to cart.
- Product details with gallery, description, specs, brand, category, SKU/barcode, size/color variants, stock, quantity selector, similar products.

## 7. Favorites and cart
- Persistent favorites & cart in localStorage (guest shopping supported).
- Price calculations, quantity updates.

## 8. Checkout
- Required: Customer name, phone number.
- Optional: Delivery address, comment.
- Order summary and total in UZS.
- Confirmation message: "Спасибо за заказ! Ваша заявка принята. Мы скоро позвоним вам для подтверждения."
- No online payment.

## 9. Customer account
- Profile, order history, favorites, personal info. Guest shopping without registration.

## 10. Routes
- Public: /, /catalog, /category/:slug, /product/:slug, /search, /favorites, /cart, /checkout, /order-success, /account
- Admin: /admin, /admin/products, /admin/categories, /admin/orders, /admin/customers, /admin/homepage, /admin/promotions, /admin/inventory, /admin/import-export, /admin/settings

## 11. Requirements
- Functional frontend with clean component architecture.
- Reusable types, hooks, services.
- Test routes, navigation, search, cart, checkout, responsive design, and TypeScript types.
- Phase 1 build.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://novasavdo.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/9c52990f-159e-4677-8814-8c63fe164e8a).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
