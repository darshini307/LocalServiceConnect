USE local_service_db;

-- 1. Insert Users (Password is 'password123' for all - in a real app this would be hashed)
INSERT INTO users (id, name, email, password, role, phone, bio, location, profession, availability, status, rating, latitude, longitude) VALUES
(1, 'John Doe', 'john@example.com', 'password123', 'seeker', '555-0101', 'Looking for reliable local services.', 'New York, NY', NULL, TRUE, 'available', 5.0, 40.7128, -74.0060),
(2, 'Alice Plumber', 'alice@example.com', 'password123', 'provider', '555-0202', 'Expert plumber with 10 years experience.', 'Brooklyn, NY', 'Plumber', TRUE, 'available', 4.8, 40.6782, -73.9442),
(3, 'Bob Sparky', 'bob@example.com', 'password123', 'provider', '555-0303', 'Licensed electrician for home and office.', 'Queens, NY', 'Electrician', TRUE, 'available', 4.9, 40.7282, -73.7949),
(4, 'Dr. Emily Smith', 'emily@example.com', 'password123', 'provider', '555-0404', 'General Practitioner available for home visits.', 'Manhattan, NY', 'Doctor', FALSE, 'offline', 5.0, 40.7831, -73.9712),
(5, 'Prof. David Miller', 'david@example.com', 'password123', 'provider', '555-0505', 'Physics and Math tutor for high school students.', 'Bronx, NY', 'Tutor', TRUE, 'busy', 4.7, 40.8448, -73.8648),
(6, 'Mike Grease', 'mike@mechanic.com', 'password123', 'provider', '555-0606', 'Mobile mechanic, I come to you.', 'Staten Island, NY', 'Mechanic', TRUE, 'available', 4.5, 40.5795, -74.1502),
(7, 'Sarah Stylist', 'sarah@style.com', 'password123', 'provider', '555-0707', 'Professional hair stylist and makeup artist.', 'Manhattan, NY', 'Hair Stylist', TRUE, 'available', 4.8, 40.7831, -73.9712);

-- 2. Insert Services
INSERT INTO services (provider_id, title, description, category, price) VALUES
(2, 'Leaky Faucet Repair', 'Fixing dripping faucets and minor leaks.', 'plumber', 50.00),
(2, 'Pipe Burst Emergency', 'Immediate response for burst pipes.', 'plumber', 120.00),
(3, 'Outlet Installation', 'Installing new electrical outlets safely.', 'electrician', 75.00),
(3, 'Full Home Wiring Inspection', 'Comprehensive safety check of your home wiring.', 'electrician', 150.00),
(4, 'General Health Checkup', 'Routine checkup including blood pressure and basic vitals.', 'doctor', 100.00),
(5, 'Math Tutoring Session', 'One hour of personalized math tutoring.', 'tutor', 40.00),
(6, 'Oil Change & Inspection', 'Standard oil change with 20-point safety inspection.', 'mechanic', 60.00),
(7, 'Haircut & Styling', 'Modern haircut and professional styling.', 'hairstylist', 55.00);

-- 3. Insert Bookings
INSERT INTO bookings (seeker_id, provider_id, service_id, status, scheduled_at) VALUES
(1, 2, 1, 'pending', '2023-11-01 10:00:00'),
(1, 3, 3, 'completed', '2023-10-25 14:30:00'),
(1, 5, 6, 'accepted', '2023-11-05 16:00:00');

-- Additional sample bookings to test nearby search and booking counts
INSERT INTO bookings (seeker_id, provider_id, service_id, status, scheduled_at) VALUES
(1, 2, 2, 'pending', '2023-11-02 11:00:00'),
(1, 3, 4, 'pending', '2023-11-03 15:00:00'),
(1, 6, 7, 'pending', '2023-11-04 09:00:00'),
(1, 7, 8, 'accepted', '2023-11-06 13:00:00');

-- 4. Insert Reviews
INSERT INTO reviews (booking_id, reviewer_id, reviewee_id, rating, comment) VALUES
(2, 1, 3, 5, 'Bob was fantastic! Arrived on time and fixed the outlet quickly.');

-- 5. Insert Chats
INSERT INTO chats (sender_id, receiver_id, message, is_read) VALUES
(1, 2, 'Hi Alice, are you available next Tuesday?', TRUE),
(2, 1, 'Yes John, I have a slot at 10 AM. Does that work?', FALSE);

-- 6. Insert Emergencies
INSERT INTO emergencies (requester_id, latitude, longitude, description, status) VALUES
(1, 40.7128, -74.0060, 'Stuck in elevator, need help!', 'open');

-- 7. Insert Worker Schedules (sample)
INSERT INTO worker_schedules (user_id, day_of_week, start_time, end_time, timezone) VALUES
(2, 1, '09:00:00', '17:00:00', 'America/New_York'),
(2, 3, '09:00:00', '17:00:00', 'America/New_York'),
(3, 2, '10:00:00', '18:00:00', 'America/New_York'),
(5, 4, '15:00:00', '20:00:00', 'America/New_York'),
(7, 5, '11:00:00', '19:00:00', 'America/New_York');
