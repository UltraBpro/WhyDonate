# WhyDonate - Streaming Donation App

A simple Next.js app that allows users to submit their name, message, and donation amount, with real-time streaming display of all submissions.

## Features

✅ **Form Submission**
- Enter name, message, and donation amount
- Input validation (length limits, amount range)
- Vietnamese language support

✅ **Real-time Streaming**
- Uses Server-Sent Events (SSE) for live updates
- Displays donations in real-time as they arrive
- No need for page refresh

✅ **Basic Security**
- Input validation (prevents empty fields, limits length)
- Amount validation (0 to 1,000,000)
- Server-side validation
- CORS enabled for client access
- XSS prevention via input sanitization

✅ **Modern UI**
- Responsive design with Tailwind CSS
- Mobile-friendly layout
- Gradient background
- Smooth animations and transitions

## File Structure

```
app/
├── page.tsx                    # Main page component
├── layout.tsx                  # Root layout
├── globals.css                 # Global styles
├── components/
│   ├── DonationForm.tsx       # Form component (client-side)
│   └── DonationStream.tsx     # Donation stream display (client-side)
└── api/
    └── donations/
        └── route.ts            # API endpoints (POST & GET)
```

## API Endpoints

### POST `/api/donations`
Submit a new donation.

**Request:**
```json
{
  "name": "Nguyễn Văn A",
  "message": "Cảm ơn vì dịch vụ tuyệt vời",
  "amount": 50000
}
```

**Response (Success):**
```json
{
  "success": true,
  "donation": {
    "id": "1234567890",
    "name": "Nguyễn Văn A",
    "message": "Cảm ơn vì dịch vụ tuyệt vời",
    "amount": 50000,
    "timestamp": 1234567890000
  }
}
```

**Response (Error):**
```json
{
  "success": false,
  "errors": ["Tên không được để trống"]
}
```

### GET `/api/donations`
Stream donations in real-time using Server-Sent Events.

## Running the App

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm build

# Start production server
npm start
```

Visit `http://localhost:3000` in your browser.

## Security Notes

- **Input Validation**: All inputs are validated on the server
- **Length Limits**: Name (50 chars), Message (500 chars)
- **Amount Range**: 0 to 1,000,000
- **In-Memory Storage**: Currently stores last 100 donations in memory (replace with database for production)
- **CORS**: Enabled for client-side requests
- **XSS Prevention**: React escapes content by default

## Future Improvements

- [ ] Database integration (MongoDB, PostgreSQL, etc.)
- [ ] Rate limiting per IP/user
- [ ] User authentication
- [ ] Persistent storage
- [ ] Admin dashboard
- [ ] Email notifications
- [ ] Payment integration (if needed)
- [ ] Image/media support
- [ ] Search and filtering

## Tech Stack

- **Framework**: Next.js 16.2.4
- **React**: 19.2.4
- **Styling**: Tailwind CSS 4
- **Language**: TypeScript

## License

MIT
