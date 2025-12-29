# Cloudflare Worker Router Template

A simple and elegant routing system for Cloudflare Workers with support for both **path parameters** and **search parameters**.

## Features

✅ Static routes (defined in class)  
✅ Dynamic routes (added at runtime)  
✅ Path parameters (`:id`, `:name`, etc.)  
✅ Search/query parameters (`?page=1&limit=10`)  
✅ Easy JSON responses  
✅ CORS support built-in

---

## Quick Start

### 1. Define Static Routes

Static routes are defined inside the class using the pattern: `METHOD-path`

```javascript
class Routes {
    ['GET-/']() {
        return new Response("Welcome!");
    }

    ['GET-/api/hello']() {
        return this.respond({ message: "Hello World!" });
    }
}
```

### 2. Add Dynamic Routes

Dynamic routes are added at runtime after creating the router instance:

```javascript
router.route = {
    method: 'GET',
    path: '/custom',
    handler: function() {
        return this.respond({ message: "Custom route!" });
    }
};
```

---

## Working with Parameters

### Path Parameters

Path parameters are defined with `:paramName` in the URL.

**Example: Get user by ID**

```javascript
['GET-/api/users/:id']() {
    const userId = this.getPathParam('id');
    
    return this.respond({
        user: { id: userId, name: `User ${userId}` }
    });
}
```

**URL:** `/api/users/123`  
**Result:** `{ user: { id: "123", name: "User 123" } }`

---

### Search Parameters

Search parameters come from the query string (`?key=value`).

**Example: Search with filters**

```javascript
['GET-/api/search']() {
    const query = this.getSearchParam('q');
    const page = this.getSearchParam('page', '1');
    
    return this.respond({ query, page });
}
```

**URL:** `/api/search?q=laptop&page=2`  
**Result:** `{ query: "laptop", page: "2" }`

---

### Combining Both

You can use path parameters AND search parameters together!

**Example: Get products with filters**

```javascript
['GET-/api/products/:category']() {
    const category = this.getPathParam('category');
    const sort = this.getSearchParam('sort', 'price');
    const inStock = this.getSearchParam('inStock') === 'true';
    
    return this.respond({
        category,
        filters: { sort, inStock }
    });
}
```

**URL:** `/api/products/electronics?sort=name&inStock=true`  
**Result:**
```json
{
    "category": "electronics",
    "filters": {
        "sort": "name",
        "inStock": true
    }
}
```

---

## Available Methods

### Path Parameters (from URL segments)

| Method | Description | Example |
|--------|-------------|---------|
| `getPathParam(key, default)` | Get path parameter | `this.getPathParam('id')` |
| `hasPathParam(key)` | Check if exists | `this.hasPathParam('id')` |
| `allPathParams` | Get all as object | `this.allPathParams` |

### Search Parameters (from query string)

| Method | Description | Example |
|--------|-------------|---------|
| `getSearchParam(key, default)` | Get search parameter | `this.getSearchParam('page', '1')` |
| `hasSearchParam(key)` | Check if exists | `this.hasSearchParam('page')` |
| `allSearchParams` | Get all as object | `this.allSearchParams` |

### Helper Methods

| Method | Description |
|--------|-------------|
| `this.respond(data, status)` | Return JSON response |
| `this.env` | Access environment variables |
| `this.request` | Access original request |
| `this.url` | Access parsed URL |

---

## Real-World Examples

### Example 1: Blog API

```javascript
// Get all posts with pagination
['GET-/api/posts']() {
    const page = this.getSearchParam('page', '1');
    const limit = this.getSearchParam('limit', '10');
    
    return this.respond({
        posts: [...],
        page: parseInt(page),
        limit: parseInt(limit)
    });
}

// Get single post by ID
['GET-/api/posts/:id']() {
    const postId = this.getPathParam('id');
    
    return this.respond({
        post: { id: postId, title: "My Post" }
    });
}

// Get comments for a post
['GET-/api/posts/:id/comments']() {
    const postId = this.getPathParam('id');
    const sort = this.getSearchParam('sort', 'newest');
    
    return this.respond({
        postId,
        comments: [...],
        sortedBy: sort
    });
}
```

**URLs:**
- `/api/posts?page=2&limit=20`
- `/api/posts/123`
- `/api/posts/123/comments?sort=oldest`

---

### Example 2: E-commerce API

```javascript
// Browse products by category
['GET-/shop/:category']() {
    const category = this.getPathParam('category');
    const minPrice = this.getSearchParam('minPrice');
    const maxPrice = this.getSearchParam('maxPrice');
    
    return this.respond({
        category,
        filters: { minPrice, maxPrice },
        products: [...]
    });
}

// Get specific product
['GET-/shop/:category/:productId']() {
    const category = this.getPathParam('category');
    const productId = this.getPathParam('productId');
    
    return this.respond({
        product: { id: productId, category }
    });
}
```

**URLs:**
- `/shop/electronics?minPrice=100&maxPrice=500`
- `/shop/electronics/laptop-123`

---

## Tips & Best Practices

### ✅ Use Defaults

Always provide default values to avoid undefined errors:

```javascript
const page = this.getSearchParam('page', '1');
const limit = this.getSearchParam('limit', '10');
```

### ✅ Validate Input

Check if required parameters exist:

```javascript
['GET-/api/search']() {
    const query = this.getSearchParam('q');
    
    if (!query) {
        return this.respond({ error: "Missing 'q' parameter" }, 400);
    }
    
    // Continue...
}
```

### ✅ Convert Types

Search params are always strings, convert when needed:

```javascript
const page = parseInt(this.getSearchParam('page', '1'));
const isActive = this.getSearchParam('active') === 'true';
```

### ✅ Use Regular Functions for Dynamic Routes

For dynamic routes to access `this`, use regular functions:

```javascript
// ✅ Good
router.route = {
    method: 'GET',
    path: '/dynamic/:id',
    handler: function() {
        const id = this.getPathParam('id');
        return this.respond({ id });
    }
};

// ❌ Bad (arrow function won't have correct 'this')
router.route = {
    method: 'GET',
    path: '/dynamic/:id',
    handler: () => {
        const id = this.getPathParam('id'); // Won't work!
    }
};
```

---

## Complete Example

```javascript
export default {
    async fetch(request, env, ctx) {
        if (request.method === 'OPTIONS') {
            return new Response(null, {
                headers: {
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
                    "Access-Control-Allow-Headers": "Content-Type",
                }
            });
        }

        const router = new Routes(request, env, ctx);
        
        // Add a dynamic route
        router.route = {
            method: 'GET',
            path: '/status/:service',
            handler: function() {
                const service = this.getPathParam('service');
                const detailed = this.getSearchParam('detailed') === 'true';
                
                return this.respond({
                    service,
                    status: 'operational',
                    detailed
                });
            }
        };

        return await router.execute();
    }
};
```

---

## Support

For issues or questions, refer to the [Cloudflare Workers documentation](https://developers.cloudflare.com/workers/).

---

**Happy routing! 🚀**