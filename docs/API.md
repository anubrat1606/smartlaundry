# Smart Laundry Management System - API Documentation

## Base URL
```
http://localhost:5000/api
```

## Authentication
Most endpoints require a Bearer token in the Authorization header:
```
Authorization: Bearer <token>
```

## Endpoints

### Authentication

#### Send OTP
```http
POST /auth/send-otp
Content-Type: application/json

{
  "phone": "+919876543210"
}
```

Response:
```json
{
  "message": "OTP sent successfully"
}
```

#### Verify OTP
```http
POST /auth/verify-otp
Content-Type: application/json

{
  "phone": "+919876543210",
  "otp": "123456"
}
```

Response:
```json
{
  "token": "jwt_token_here",
  "user": {
    "id": "user_id",
    "phone": "+919876543210",
    "sapId": "SAP001",
    "name": "Student Name",
    "role": "STUDENT"
  }
}
```

#### Staff Login
```http
POST /auth/staff/login
Content-Type: application/json

{
  "email": "staff@laundry.com",
  "password": "password"
}
```

### Orders

#### Create Order (Student)
```http
POST /orders
Authorization: Bearer <token>
Content-Type: application/json

{
  "hostel": "Hostel A",
  "roomNumber": "101",
  "clothesCount": 5,
  "serviceType": "WASH_IRON",
  "isPriority": false
}
```

Response:
```json
{
  "id": "order_id",
  "orderId": "LND001",
  "userId": "user_id",
  "hostel": "Hostel A",
  "roomNumber": "101",
  "clothesCount": 5,
  "serviceType": "WASH_IRON",
  "isPriority": false,
  "status": "RECEIVED",
  "totalCost": 75,
  "estimatedCompletion": "2024-01-26T10:00:00.000Z",
  "createdAt": "2024-01-25T10:00:00.000Z"
}
```

#### Get My Orders (Student)
```http
GET /orders/my-orders
Authorization: Bearer <token>
```

#### Get All Orders (Staff/Admin)
```http
GET /orders/staff
Authorization: Bearer <token>
```

#### Update Order Status (Staff/Admin)
```http
PATCH /orders/:id/status
Authorization: Bearer <token>
Content-Type: application/json

{
  "status": "WASHING"
}
```

Valid statuses: `RECEIVED`, `WASHING`, `IRONING`, `READY`, `COLLECTED`

### Admin

#### Get Analytics
```http
GET /admin/analytics
Authorization: Bearer <token>
```

Response:
```json
{
  "totalRevenue": 325,
  "dailyOrders": [
    { "date": "2024-01-19", "count": 2 },
    { "date": "2024-01-20", "count": 1 }
  ],
  "serviceBreakdown": [
    { "name": "Wash Only", "value": 10 },
    { "name": "Wash + Iron", "value": 15 }
  ]
}
```

#### Get Staff List
```http
GET /admin/staff
Authorization: Bearer <token>
```

#### Get Pricing
```http
GET /admin/pricing
Authorization: Bearer <token>
```

#### Update Pricing
```http
POST /admin/pricing
Authorization: Bearer <token>
Content-Type: application/json

{
  "wash": 8,
  "iron": 7,
  "washIron": 15,
  "dryCleanSmall": 50,
  "dryCleanLarge": 100,
  "priorityExtra": 20,
  "estimatedHours": 24
}
```

#### Export Report
```http
GET /admin/export
Authorization: Bearer <token>
```

Returns CSV file with all orders.

### Staff

#### Get Orders
```http
GET /staff/orders
Authorization: Bearer <token>
```

## Error Responses

All endpoints may return error responses:

```json
{
  "error": "Error message here"
}
```

Common HTTP status codes:
- `400` - Bad Request (invalid input)
- `401` - Unauthorized (missing or invalid token)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found
- `500` - Internal Server Error

## Rate Limiting
API is rate-limited to prevent abuse. Default: 100 requests per 15 minutes per IP.

## CORS
API supports CORS from configured frontend URL (default: http://localhost:3000)
