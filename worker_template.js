/**
 * Welcome to Cloudflare Workers! This is your first worker.
 *
 * - Run `npm run dev` in your terminal to start a development server
 * - Open a browser tab at http://localhost:8787/ to see your worker in action
 * - Run `npm run deploy` to publish your worker
 *
 * Learn more at https://developers.cloudflare.com/workers/
*/

const ORIGIN = "*";
const METHODS = "GET, POST, PUT, DELETE, OPTIONS";

class Routes {
	constructor(request, env, ctx) {
		this.env = env;
		this.ctx = ctx;
		this.request = request;
		this.url = new URL(request.url);
		this.routes = {}; 
		this.pathParams = {};
		
		this.searchParams = this.url.searchParams;
		
		this.respond = (JsonData, status = 200) => {
			return new Response(JSON.stringify(JsonData), {
				status,
				headers: {
					"Content-Type": "application/json",
					"Access-Control-Allow-Origin": ORIGIN
				}
			});
		};
		
		// Register all routes automatically
		this.registerRoutes();
	}

	set route({ method, path, handler }) {
		const key = `${method}-${path}`;
		this.routes[key] = handler.bind(this);
	}

	matchRoute(method, pathname) {
		const exactKey = `${method}-${pathname}`;
		if (this.routes[exactKey]) {
			return { handler: this.routes[exactKey], params: {} };
		}

		for (const [routeKey, handler] of Object.entries(this.routes)) {
			const [routeMethod, routePath] = routeKey.split('-', 2);
			
			if (routeMethod !== method) continue;

			const paramNames = [];
			const pattern = routePath.replace(/:([^/]+)/g, (_, paramName) => {
				paramNames.push(paramName);
				return '([^/]+)';
			});

			const regex = new RegExp(`^${pattern}$`);
			const match = pathname.match(regex);

			if (match) {
				const params = {};
				paramNames.forEach((name, index) => {
					params[name] = match[index + 1];
				});

				return { handler, params };
			}
		}

		return null;
	}

	get route() {
		const method = this.request.method;
		const pathname = this.url.pathname;
		
		const matched = this.matchRoute(method, pathname);
		
		if (matched) {
			this.pathParams = matched.params; 
			return matched.handler;
		}
		
		return null;
	}

	// ===== PATH PARAMETER METHODS (from URL segments like /api/users/:id) =====
	
	getPathParam(key, defaultValue = null) {
		return this.pathParams[key] || defaultValue;
	}

	hasPathParam(key) {
		return key in this.pathParams;
	}

	get allPathParams() {
		return this.pathParams;
	}

	// ===== SEARCH/QUERY PARAMETER METHODS (from URL like ?page=1&limit=10) =====
	
	getSearchParam(key, defaultValue = null) {
		return this.searchParams.get(key) || defaultValue;
	}

	hasSearchParam(key) {
		return this.searchParams.has(key);
	}

	get allSearchParams() {
		return Object.fromEntries(this.searchParams);
	}

	registerRoutes() {
		const methods = Object.getOwnPropertyNames(Object.getPrototypeOf(this));
		
		methods.forEach(method => {
			const match = method.match(/^([A-Z]+)-(.+)$/);
			if (match) {
				const [, httpMethod, path] = match;
				const key = `${httpMethod}-${path}`;
				this.routes[key] = this[method].bind(this);
			}
		});
	}

	async execute() {
		const handler = this.route;
		
		if (handler) {
			return await handler();
		}
		
		return this.respond({ error: "Route not found", path: this.url.pathname }, 404);
	}

	// ===== STATIC ROUTES WITH PATH PARAMETERS =====
	
	['GET-/']() {
		return new Response("Welcome to my worker");
	}

	['GET-/api/hello']() {
		const name = this.getSearchParam('name', 'Guest');
		return this.respond({ 
			message: `Hello, ${name}!`,
			searchParams: this.allSearchParams
		});
	}

	['GET-/api/users/:id']() {
		const userId = this.getPathParam('id');
		const includeDetails = this.getSearchParam('details') === 'true'; // Search param
		
		return this.respond({
			user: {
				id: userId,
				name: `User ${userId}`,
				email: `user${userId}@example.com`
			},
			includeDetails,
			pathParams: this.allPathParams,
			searchParams: this.allSearchParams
		});
	}

	['GET-/api/posts/:postId/comments/:commentId']() {
		const postId = this.getPathParam('postId');
		const commentId = this.getPathParam('commentId');
		const format = this.getSearchParam('format', 'json');
		
		return this.respond({
			post: { id: postId },
			comment: { id: commentId, postId },
			format,
			pathParams: this.allPathParams,
			searchParams: this.allSearchParams
		});
	}

	['GET-/api/search/:category']() {
		const category = this.getPathParam('category');
		const query = this.getSearchParam('q');
		const page = parseInt(this.getSearchParam('page', '1'));
		const limit = parseInt(this.getSearchParam('limit', '10'));
		
		return this.respond({
			category,
			query,
			page,
			limit,
			results: [
				{ id: 1, title: `${category} result for ${query}` }
			],
			pathParams: this.allPathParams,
			searchParams: this.allSearchParams
		});
	}

	['POST-/api/users/:id/update']() {
		const userId = this.getPathParam('id');
		const notify = this.getSearchParam('notify') === 'true';
		
		return this.respond({
			message: `User ${userId} updated`,
			notify,
			pathParams: this.allPathParams
		}, 200);
	}

	['GET-/api/products/:category/:productId']() {
		const category = this.getPathParam('category');
		const productId = this.getPathParam('productId');
		
		const sort = this.getSearchParam('sort', 'price');
		const order = this.getSearchParam('order', 'asc');
		const inStock = this.getSearchParam('inStock') === 'true';
		
		return this.respond({
			product: {
				id: productId,
				category,
				name: `Product ${productId}`
			},
			filters: {
				sort,
				order,
				inStock
			},
			pathParams: this.allPathParams,
			searchParams: this.allSearchParams
		});
	}
}

export default {
	async fetch(request, env, ctx) {
		// Handle CORS preflight
		if (request.method === 'OPTIONS') {
			return new Response(null, {
				headers: {
					"Access-Control-Allow-Origin": ORIGIN,
					"Access-Control-Allow-Methods": METHODS,
					"Access-Control-Allow-Headers": "Content-Type",
				}
			});
		}

		const router = new Routes(request, env, ctx);
		
		// ===== DYNAMIC ROUTES WITH PATH PARAMETERS =====
		
		router.route = {
			method: 'GET',
			path: '/dynamic/:name',
			handler: function() {
				const name = this.getPathParam('name');
				const greeting = this.getSearchParam('greeting', 'Hello');
				
				return this.respond({
					message: `${greeting}, ${name}!`,
					pathParams: this.allPathParams,
					searchParams: this.allSearchParams
				});
			}
		};

		router.route = {
			method: 'GET',
			path: '/products/:category/:id',
			handler: function() {
				const category = this.getPathParam('category');
				const id = this.getPathParam('id');
				const discount = this.getSearchParam('discount');
				const priceRange = this.getSearchParam('price');
				
				return this.respond({
					product: {
						id,
						category,
						name: `Product ${id} in ${category}`,
						discount: discount || 'none',
						priceRange: priceRange || 'all'
					},
					pathParams: this.allPathParams,
					searchParams: this.allSearchParams
				});
			}
		};

		router.route = {
			method: 'DELETE',
			path: '/api/items/:id',
			handler: function() {
				const id = this.getPathParam('id');
				const permanent = this.getSearchParam('permanent') === 'true';
				const reason = this.getSearchParam('reason');
				
				return this.respond({
					message: `Item ${id} deleted`,
					permanent,
					reason: reason || 'not specified',
					pathParams: this.allPathParams,
					searchParams: this.allSearchParams
				});
			}
		};

		return await router.execute();
	},
};