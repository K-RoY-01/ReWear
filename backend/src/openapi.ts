/**
 * Minimal OpenAPI 3.0 description of the public API surface.
 *
 * Served at `GET /api/docs/openapi.json` and importable into Postman / Swagger
 * Editor. Kept intentionally declarative — the schemas mirror the validators.
 */
export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'ReWear API',
    version: '1.0.0',
    description:
      'AI-powered circular fashion platform API. All endpoints return { success, data } on success and { success: false, message, code } on failure. Authentication uses an httpOnly session cookie (credentials: include) or a Bearer token when AUTH_TRANSPORT=bearer.',
  },
  servers: [
    { url: 'http://localhost:5000', description: 'Local development' },
    { url: 'https://rewear-api.onrender.com', description: 'Example production host' },
  ],
  tags: [
    { name: 'Auth' },
    { name: 'Users' },
    { name: 'Wardrobe' },
    { name: 'AI' },
    { name: 'Outfits' },
    { name: 'Marketplace' },
    { name: 'Requests' },
    { name: 'Transactions' },
    { name: 'Sustainability' },
    { name: 'Notifications' },
    { name: 'Uploads' },
  ],
  security: [{ cookieAuth: [] }, { bearerAuth: [] }],
  components: {
    securitySchemes: {
      cookieAuth: { type: 'apiKey', in: 'cookie', name: 'rewear_session' },
      bearerAuth: { type: 'http', scheme: 'bearer' },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string' },
          code: { type: 'string', example: 'VALIDATION_ERROR' },
        },
      },
    },
  },
  paths: {
    '/api/health': { get: { tags: ['Auth'], summary: 'Service health', responses: { '200': { description: 'OK' } } } },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Create an account',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 8 },
                  location: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { '201': { description: 'Account created' }, '409': { description: 'Email taken' } },
      },
    },
    '/api/auth/login': { post: { tags: ['Auth'], summary: 'Sign in', responses: { '200': { description: 'Signed in' }, '401': { description: 'Invalid credentials' } } } },
    '/api/auth/logout': { post: { tags: ['Auth'], summary: 'Sign out', responses: { '200': { description: 'Signed out' } } } },
    '/api/auth/me': { get: { tags: ['Auth'], summary: 'Current user', responses: { '200': { description: 'OK' }, '401': { description: 'Anonymous' } } } },
    '/api/users/me': {
      get: { tags: ['Users'], summary: 'Profile', responses: { '200': { description: 'OK' } } },
      patch: { tags: ['Users'], summary: 'Update profile', responses: { '200': { description: 'Updated' } } },
    },
    '/api/users/me/preferences': { patch: { tags: ['Users'], summary: 'Update preferences', responses: { '200': { description: 'Updated' } } } },
    '/api/wardrobe': {
      get: { tags: ['Wardrobe'], summary: 'List wardrobe items', parameters: [{ name: 'search', in: 'query', schema: { type: 'string' } }, { name: 'category', in: 'query', schema: { type: 'string' } }, { name: 'sort', in: 'query', schema: { type: 'string' } }], responses: { '200': { description: 'OK' } } },
      post: { tags: ['Wardrobe'], summary: 'Create wardrobe item', responses: { '201': { description: 'Created' } } },
    },
    '/api/wardrobe/{id}': {
      get: { tags: ['Wardrobe'], summary: 'Get item', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'OK' } } },
      patch: { tags: ['Wardrobe'], summary: 'Update item', responses: { '200': { description: 'Updated' } } },
      delete: { tags: ['Wardrobe'], summary: 'Delete item', responses: { '200': { description: 'Deleted' } } },
    },
    '/api/wardrobe/{id}/wear': { post: { tags: ['Wardrobe'], summary: 'Record a wear', responses: { '200': { description: 'Recorded' } } } },
    '/api/wardrobe/{id}/analysis': { get: { tags: ['Wardrobe'], summary: 'Analysis history', responses: { '200': { description: 'OK' } } } },
    '/api/ai/analyze-clothing': {
      post: {
        tags: ['AI'],
        summary: 'Analyse an uploaded garment photo',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['imageUrl'],
                properties: {
                  imageUrl: { type: 'string', description: 'URL returned by POST /api/uploads/image' },
                  description: { type: 'string' },
                  categoryHint: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Analysis (source: backend | demo)' },
          '503': { description: 'AI provider unavailable' },
        },
      },
    },
    '/api/ai/analyze-clothing/confirm': { post: { tags: ['AI'], summary: 'Save reviewed analysis to a wardrobe item', responses: { '200': { description: 'Saved' } } } },
    '/api/ai/recommend-outfits': { post: { tags: ['AI'], summary: 'Generate outfit combinations from owned items', responses: { '200': { description: 'Recommendations' }, '400': { description: 'Wardrobe too small or invalid ids' } } } },
    '/api/outfits': {
      get: { tags: ['Outfits'], summary: 'List saved outfits', responses: { '200': { description: 'OK' } } },
      post: { tags: ['Outfits'], summary: 'Save an outfit', responses: { '201': { description: 'Saved' } } },
    },
    '/api/outfits/{id}': {
      get: { tags: ['Outfits'], summary: 'Get saved outfit', responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Outfits'], summary: 'Delete saved outfit', responses: { '200': { description: 'Deleted' } } },
    },
    '/api/marketplace/listings': {
      get: {
        tags: ['Marketplace'],
        summary: 'Browse listings',
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'type', in: 'query', schema: { type: 'string', enum: ['Exchange', 'Donation', 'Sale', 'Repair'] } },
          { name: 'condition', in: 'query', schema: { type: 'string' } },
          { name: 'sort', in: 'query', schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'pageSize', in: 'query', schema: { type: 'integer', default: 12 } },
        ],
        responses: { '200': { description: 'Paginated listings' } },
      },
      post: { tags: ['Marketplace'], summary: 'Create listing', responses: { '201': { description: 'Created' } } },
    },
    '/api/marketplace/listings/mine': { get: { tags: ['Marketplace'], summary: 'My listings', responses: { '200': { description: 'OK' } } } },
    '/api/marketplace/listings/{id}': {
      get: { tags: ['Marketplace'], summary: 'Listing detail', responses: { '200': { description: 'OK' } } },
      patch: { tags: ['Marketplace'], summary: 'Update own listing', responses: { '200': { description: 'Updated' } } },
      delete: { tags: ['Marketplace'], summary: 'Remove own listing', responses: { '200': { description: 'Removed' } } },
    },
    '/api/marketplace/listings/{id}/status': { patch: { tags: ['Marketplace'], summary: 'Activate / deactivate', responses: { '200': { description: 'Updated' } } } },
    '/api/requests': {
      get: { tags: ['Requests'], summary: 'Sent + received requests', responses: { '200': { description: 'OK' } } },
      post: { tags: ['Requests'], summary: 'Send a request', responses: { '201': { description: 'Created' }, '409': { description: 'Duplicate open request' } } },
    },
    '/api/requests/{id}/status': { patch: { tags: ['Requests'], summary: 'Accept or decline (owner only)', responses: { '200': { description: 'Updated' } } } },
    '/api/requests/{id}/cancel': { post: { tags: ['Requests'], summary: 'Cancel own pending request', responses: { '200': { description: 'Cancelled' } } } },
    '/api/transactions': { get: { tags: ['Transactions'], summary: 'My transactions', responses: { '200': { description: 'OK' } } } },
    '/api/transactions/{id}/status': { patch: { tags: ['Transactions'], summary: 'Complete or cancel (participants only)', responses: { '200': { description: 'Updated' } } } },
    '/api/sustainability/summary': { get: { tags: ['Sustainability'], summary: 'Dashboard metrics from real records', responses: { '200': { description: 'OK' } } } },
    '/api/sustainability/activities': {
      get: { tags: ['Sustainability'], summary: 'Activity history', responses: { '200': { description: 'OK' } } },
      post: { tags: ['Sustainability'], summary: 'Log an offline circular action', responses: { '201': { description: 'Logged' } } },
    },
    '/api/sustainability/score': { get: { tags: ['Sustainability'], summary: 'Deterministic activity score + formula', responses: { '200': { description: 'OK' } } } },
    '/api/notifications': { get: { tags: ['Notifications'], summary: 'List notifications', responses: { '200': { description: 'OK' } } } },
    '/api/notifications/unread-count': { get: { tags: ['Notifications'], summary: 'Unread count', responses: { '200': { description: 'OK' } } } },
    '/api/notifications/read-all': { patch: { tags: ['Notifications'], summary: 'Mark all read', responses: { '200': { description: 'OK' } } } },
    '/api/notifications/{id}/read': { patch: { tags: ['Notifications'], summary: 'Mark one read', responses: { '200': { description: 'OK' } } } },
    '/api/uploads/image': {
      post: {
        tags: ['Uploads'],
        summary: 'Upload an image (multipart/form-data, field "image")',
        parameters: [{ name: 'purpose', in: 'query', schema: { type: 'string', enum: ['wardrobe', 'listing', 'avatar', 'analysis'] } }],
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: { image: { type: 'string', format: 'binary' } },
              },
            },
          },
        },
        responses: { '201': { description: 'Uploaded' }, '415': { description: 'Unsupported type' }, '413': { description: 'Too large' } },
      },
      delete: { tags: ['Uploads'], summary: 'Delete an unused upload', responses: { '200': { description: 'Deleted' } } },
    },
  },
} as const;
