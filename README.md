# FoodSave

A campus food surplus and discount application. Cafeterias and campus vendors list discounted surplus meals, and students reserve portions for collection before a deadline.

## Current frontend

- Responsive student landing page and sample meal listings.
- Swipeable meal-card stack, mouse dragging and keyboard navigation.
- Saved-meal and hot-deal filters.
- Sample reservations, pickup references and cancellations in browser storage.
- Three-photo hero slideshow with pause/play and reduced-motion support.
- Oakes Grotesk display text, Nunito Sans body text and local Google Material Icons.

## Run locally

Open `index.html` using VS Code Live Server, or run this command from the project folder:

```sh
php -S 127.0.0.1:8088
```

Then visit `http://127.0.0.1:8088`.

No package installation or build step is required. The fonts, icons and photos are local assets. Meal photos are generated illustrations for the prototype. Font license files are retained where supplied.

## Next development stage

Add vendor meal posting and collection screens, then connect the frontend to PHP with Laravel and a PostgreSQL database. Move shared page markup into Blade templates.

The current prototype does not submit real orders or process payments. Reservations and availability are stored in one browser, so server-side validation, user roles and shared inventory still need implementation.
