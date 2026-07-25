# Local Service Connection App

A full-stack web application connecting service seekers with local professionals.

## Features
- **User Roles**: Separate registration for Seekers and Providers.
- **Service Categories**: Mechanics, Plumbers, Doctors, Tutors, etc.
- **Booking System**: Request and manage service appointments.
- **Real-time Chat**: Built-in messaging system with WebSocket support.
- **Location-Based Search**: Find services near your location using geolocation.
- **Real-time Updates**: Backend changes instantly reflect on the frontend via WebSocket.
- **Emergency Help**: SOS button with geolocation sharing.
- **AI Integration**: Placeholder for future AI features.

## Tech Stack
- **Frontend**: React.js, Vanilla CSS (Glassmorphism design) - No Vite, Built with esbuild
- **Backend**: Node.js, Express, Socket.io
- **Database**: MySQL
- **Real-time Communication**: Socket.io WebSocket

## Project Structure
```
local-service-connection/
├── client/                 # Frontend React application
│   ├── src/
│   │   ├── pages/         # Page components
│   │   ├── components/    # Reusable components
│   │   ├── utils/         # Utility functions (geolocation, etc.)
│   │   ├── App.jsx        # Main app component with Socket.io
│   │   └── main.jsx       # React entry point
│   ├── dist/              # Built output (generated)
│   ├── index.html         # HTML template
│   ├── build.js           # Custom esbuild script
│   └── package.json
│
├── server/                 # Backend Express application
│   ├── routes/            # API routes
│   ├── db.js             # Database connection
│   ├── server.js         # Main server with Socket.io & static file serving
│   ├── schema.sql        # Database schema
│   ├── seed_data.sql     # Sample data
│   ├── .env              # Environment variables
│   └── package.json
│
└── README.md
```

## Setup Instructions

### Prerequisites
1. Install [Node.js](https://nodejs.org/) (v14 or higher)
2. Install [XAMPP](https://www.apachefriends.org/) and start Apache & MySQL
3. Have a text editor or IDE (VS Code recommended)

### Database Setup
1. Open XAMPP Control Panel and start **MySQL**.
2. Go to `http://localhost/phpmyadmin`.
3. Create a new database named `local_service_db` (or import using the SQL file):
   - Click "New" in the left panel
   - Database name: `local_service_db`
   - Click "Create"
4. Import `server/schema.sql` into the database:
   - Select the database
   - Go to "Import" tab
   - Choose `schema.sql` file
   - Click "Import"
5. (Optional) Import `server/seed_data.sql` for sample data:
   - Repeat step 4 with `seed_data.sql`

### Backend Setup
1. Open terminal and navigate to the server folder:
   ```bash
   cd server
   npm install
   ```

2. Verify `.env` file has correct database credentials:
   ```
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=local_service_db
   JWT_SECRET=your_jwt_secret_key_12345
   PORT=3000
   ```

3. Start the server:
   ```bash
   npm run dev
   ```
   The server will run on `http://localhost:3000` and serve both API and static files.

### Frontend Setup
1. Open a new terminal and navigate to the client folder:
   ```bash
   cd client
   npm install
   ```

2. Build and serve the frontend:
   ```bash
   npm run build
   ```
   This will:
   - Bundle React with esbuild
   - Copy CSS files to the `dist` folder
   - Generate `bundle.js` that will be served by the server

3. The frontend will be accessible at `http://localhost:3000`

### Running the Full Application

**Option 1: Using npm scripts (Recommended)**
- Terminal 1 (Backend):
  ```bash
  cd server
  npm run dev
  ```
- Terminal 2 (Frontend):
  ```bash
  cd client
  npm run dev  # Watches for changes and rebuilds automatically
  ```

**Option 2: Production Mode**
- Terminal 1:
  ```bash
  cd server
  npm start
  ```
- The frontend is already built and served by the server at `http://localhost:3000`

## How It Works

### Location-Based Services
1. When you open the app, you'll be prompted to allow location access
2. The app uses the browser's Geolocation API to get your coordinates
3. Services are filtered based on your location and a configurable radius (1-50 km)
4. The nearby services endpoint uses the Haversine formula to calculate distances

### Real-time Updates
1. The frontend connects to the backend via WebSocket
2. Any service or user status updates broadcast automatically
3. The Services page instantly updates when providers change availability
4. No manual refresh needed - changes appear in real-time

### Database Location Storage
- User locations are stored with `latitude` and `longitude` columns
- Providers can register their location
- The `/api/services/nearby` endpoint queries services within a specified radius

## API Endpoints

### Authentication (`/api/auth`)
- `POST /register` - Register (body: name, email, password, role, profession?, latitude?, longitude?, location?)
- `POST /login` - Login (body: email, password); returns `token` and `user`
- `GET /me` - Current user (header: `x-auth-token`)
- `GET /me/nearby?radius=5` - Current user + nearby services (header: `x-auth-token`)
- `POST /location` - Update user location (header: `x-auth-token`; body: latitude?, longitude?, location?)

### Services (`/api/services`)
- `GET /` - All available services
- `GET /nearby?latitude=&longitude=&radius=5` - Services within radius (km)

### Bookings (`/api/bookings`) — requires `x-auth-token`
- `POST /` - Create booking (body: provider_id, service_id?, scheduled_at?)
- `GET /` - List bookings (seeker or provider)
- `PUT /:id` - Update status (body: status: pending|accepted|completed|cancelled)

### Reviews (`/api/reviews`)
- `POST /` - Create review (header: `x-auth-token`; body: booking_id, reviewee_id, rating, comment?)
- `GET /?reviewee_id=&booking_id=` - List reviews

### Chats (`/api/chats`) — requires `x-auth-token`
- `GET /conversations` - List conversations
- `GET /messages/:otherId` - Messages with another user
- `POST /messages` - Send message (body: receiver_id, message)
- `PUT /messages/read/:otherId` - Mark messages from user as read

### Emergencies (`/api/emergencies`) — requires `x-auth-token`
- `POST /` - Create emergency (body: latitude?, longitude?, description?)
- `GET /` - List (query: `mine=true` for own only; `status=open|resolved`)
- `GET /nearby?latitude=&longitude=&radius=10` - Open emergencies nearby (for providers)
- `PUT /:id` - Update status (body: status: open|resolved)

### Workers (`/api/workers`)
- `GET /nearby?latitude=&longitude=&radius=10&category=` - Nearby providers with schedule windows
- `PUT /me/status` - Update current provider status (header: `x-auth-token`; body: status=available|busy|offline)
- `GET /:id/schedule` - Get provider schedule windows
- `PUT /me/schedule` - Replace current provider schedule (header: `x-auth-token`; body: { windows: [...] })

### Recommendations (`/api/recommendations`)
- `GET /workers?latitude=&longitude=&radius=10&category=` - Heuristic ranked providers with `score` + `explanations`

### SMS (`/api/sms`)
- `POST /twilio/webhook` - Twilio inbound webhook (SMS booking commands)

### Health
- `GET /api` - Health check ("API is running...")

## WebSocket Events

### Server Emits
- `service_update` - When a service is updated
- `user_status_update` - When a user's availability changes
- `user_disconnected` - When a user disconnects
- `booking_created` - When a booking is created
- `booking_updated` - When a booking status changes
- `review_created` - When a review is created
- `emergency_created` - When an emergency is created
- `emergency_updated` - When an emergency is updated

### Client Emits
- `service_updated` - When client updates a service
- `user_status_changed` - When user's status changes
- `join_room` - Join a chat room
- `send_message` - Send a chat message

## Features Implementation Guide

### Adding Geolocation to a Component
```javascript
import { getUserLocation, getNearbyServices } from './utils/geolocation';

const location = await getUserLocation();
const services = await getNearbyServices(location.latitude, location.longitude, 5);
```

### Real-time Updates in Components
```javascript
useEffect(() => {
    socket.on('service_update', (data) => {
        // Handle service update
    });
}, [socket]);
```

## Troubleshooting

### Port Already in Use
```bash
# Find process using port 3000
lsof -i :3000  # macOS/Linux
netstat -ano | findstr :3000  # Windows

# Kill the process
kill -9 <PID>
```

### Database Connection Error
- Ensure MySQL is running in XAMPP Control Panel
- Check `.env` file database credentials
- Verify database `local_service_db` exists
- Check phpmyadmin on http://localhost/phpmyadmin

### Frontend Not Updating
- Check browser console for location permission errors
- Ensure Socket.io connection is established (check Network tab)
- Clear browser cache and reload
- Verify both frontend and backend are running

### esbuild Build Errors
```bash
# Clear node_modules and reinstall
cd client
rm -rf node_modules package-lock.json
npm install
npm run build
```

## Environment Variables

Create a `.env` file in the `server` folder:
```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=local_service_db
JWT_SECRET=your_secret_key
PORT=3000
NODE_ENV=development

# Optional: CORS restriction for production
# CORS_ORIGIN=https://your-domain.com

# Optional: Twilio SMS booking
# TWILIO_ACCOUNT_SID=
# TWILIO_AUTH_TOKEN=
# TWILIO_FROM_NUMBER=+1234567890
# PUBLIC_BASE_URL=https://your-domain.com
# TWILIO_VALIDATE_SIGNATURE=true
```

## Deployment (ready-to-deploy)

### Docker (recommended)
1. Copy env template and set secrets:
   ```bash
   cp .env.example .env
   # Edit .env: set JWT_SECRET, DB_PASSWORD, MYSQL_ROOT_PASSWORD
   # (Optional) Set Twilio vars for SMS booking: TWILIO_*, PUBLIC_BASE_URL
   ```
2. Build and run:
   ```bash
   docker compose up -d --build
   ```
3. App: `http://localhost:3000` (or the port in `PORT`).

The app container builds the client, runs the Node server, and serves the SPA. MySQL runs in a separate container; schema and seed run on first start.

### Manual production
1. Install all dependencies: `npm run install:all`
2. Build client: `npm run build`
3. Set environment variables (see `server/.env.example`).
4. Run server: `npm start` (from repo root) or `cd server && node server.js`

For production, set `NODE_ENV=production`, a strong `JWT_SECRET`, and optionally `CORS_ORIGIN` to your frontend origin.

### Twilio SMS setup (optional)
- Configure a Twilio phone number “Messaging webhook” to:\n  `POST {PUBLIC_BASE_URL}/api/sms/twilio/webhook`\n- Set in env: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`, `PUBLIC_BASE_URL`.\n- Keep `TWILIO_VALIDATE_SIGNATURE=true` in production (requires correct `PUBLIC_BASE_URL`).\n\nSMS commands:\n- `NEARBY plumber`\n- `BOOK 12 2026-03-02 14:30`\n- `STATUS`\n- `HELP`

## Notes
- The app uses esbuild for bundling (no Vite).
- All real-time features use Socket.io.
- Location data is stored and used for nearby services/emergencies.
- Chats and emergencies have full REST APIs in addition to Socket.io.

## Usage
- Register as a **Provider** to list services.
- Register as a **Seeker** to find and book services.
- Use the **Emergency** button for immediate help simulation.
- Use the **Chat** feature to communicate.
