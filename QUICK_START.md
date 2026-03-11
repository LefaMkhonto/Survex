# Quick Start Guide

## 1. Apply Database Migration

Run the migration to update your database schema:

```bash
npx drizzle-kit push
```

Or if using a separate migration environment:

```bash
npx drizzle-kit migrate
```

## 2. Create Supabase Storage Buckets

You need to create storage buckets for business and listing images:

1. Go to your Supabase Dashboard
2. Navigate to Storage
3. Create a new bucket named: `listing-images`
4. Create a new bucket named: `business-images`
5. Make both buckets **public** (or configure equivalent public read policies)

## 3. Ensure Categories Exist

Make sure you have categories and subcategories in your database. If not, you can add them through your database or create a seeder script.

Example categories:

- Hair & Beauty → Braids, Makeup, Nails
- Food & Restaurants → Burgers, Pizza, Desserts
- Automotive → Engine Repair, Body Work
- Retail → Clothing, Electronics

## 4. Start the Development Server

```bash
npm run dev
```

## 5. Test the Menu System

1. Navigate to: `http://localhost:3000/dashboard`
2. Click "Menu" in the sidebar
3. Create your first section:
   - Go to "Categories" tab
   - Click "Add Category"
   - Select a subcategory
   - Give it a custom name
   - Save
4. Add items to your section:
   - Go to "Items" tab
   - Click "Add Item"
   - Fill in the form
   - Upload an image (optional)
   - Save
5. View your menu:
   - Go to "Overview" tab
   - See your sections and items organized

## Troubleshooting

### "No subcategories found"

- Make sure you have populated the `subcategories` table
- Check that subcategories have a valid `category_id` reference

### "Failed to upload image"

- Verify the `listing-images` and `business-images` buckets exist in Supabase Storage
- Check bucket permissions (should be public or have appropriate policy)
- Verify your Supabase credentials are correct in `.env`

### "User not authenticated"

- Make sure you're logged in
- Check that your session is valid
- Try logging out and back in

### TypeScript errors showing

- Run: `npm install` to ensure all dependencies are installed
- The errors about module resolution should resolve after TypeScript server restarts
- Try reloading VS Code window

## Next Steps

- Customize section names for your business
- Upload high-quality images for your items
- Set appropriate prices
- Organize items into logical sections
- Toggle availability as needed
- Add preparation/duration times for services
