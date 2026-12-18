export type RoomStatus = 'READY' | 'OCCUPIED' | 'CLEANING' | 'OUT_OF_SERVICE';
export type BookingStatus = 'CONFIRMED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED';
export type TaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
export type TaskType = 'CHECKOUT_CLEANING' | 'DAILY_CLEANING' | 'DEEP_CLEANING' | 'INSPECTION';
export type IdentityType = 'PASSPORT' | 'NATIONAL_ID' | 'DRIVING_LICENSE' | 'OTHER';

export const ROOM_STATUSES: RoomStatus[] = ['READY', 'OCCUPIED', 'CLEANING', 'OUT_OF_SERVICE'];
export const BOOKING_STATUSES: BookingStatus[] = ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED'];
export const TASK_STATUSES: TaskStatus[] = ['PENDING', 'IN_PROGRESS', 'COMPLETED'];
export const TASK_TYPES: TaskType[] = ['CHECKOUT_CLEANING', 'DAILY_CLEANING', 'DEEP_CLEANING', 'INSPECTION'];
export const IDENTITY_TYPES: IdentityType[] = ['PASSPORT', 'NATIONAL_ID', 'DRIVING_LICENSE', 'OTHER'];

export const LABELS: Record<string, string> = {
  READY: 'Ready',
  OCCUPIED: 'Occupied',
  CLEANING: 'Cleaning',
  OUT_OF_SERVICE: 'Out of service',
  CONFIRMED: 'Confirmed',
  CHECKED_IN: 'Checked in',
  CHECKED_OUT: 'Checked out',
  CANCELLED: 'Cancelled',
  PENDING: 'Pending',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Completed',
  CHECKOUT_CLEANING: 'Checkout cleaning',
  DAILY_CLEANING: 'Daily cleaning',
  DEEP_CLEANING: 'Deep cleaning',
  INSPECTION: 'Inspection',
  PASSPORT: 'Passport',
  NATIONAL_ID: 'National ID',
  DRIVING_LICENSE: 'Driving licence',
  OTHER: 'Other',
};

export const label = (value: string | null | undefined): string => (value ? (LABELS[value] ?? value) : '');

// ---- room types
export interface RoomType {
  roomTypeId: number;
  typeName: string;
  description: string | null;
  baseRate: number;
  maxOccupancy: number;
  roomCount: number;
}
export interface RoomTypeRequest {
  typeName: string;
  description: string | null;
  baseRate: number;
  maxOccupancy: number;
}

// ---- rooms
export interface Room {
  roomId: number;
  roomNumber: string;
  floor: number;
  roomTypeId: number;
  typeName: string;
  baseRate: number;
  maxOccupancy: number;
  roomStatus: RoomStatus;
  active: boolean;
}
export interface RoomRequest {
  roomNumber: string;
  floor: number;
  roomTypeId: number;
  roomStatus: RoomStatus | null;
  active: boolean | null;
}

// ---- guests
export interface Guest {
  guestId: number;
  guestCode: string;
  fullName: string;
  phone: string;
  email: string | null;
  address: string | null;
  identityType: IdentityType;
  identityReference: string;
}
export interface GuestRequest {
  guestCode: string | null;
  fullName: string;
  phone: string;
  email: string | null;
  address: string | null;
  identityType: IdentityType;
  identityReference: string;
}

// ---- reservations
export interface Reservation {
  reservationId: number;
  reservationNumber: string;
  guestId: number;
  guestName: string;
  guestCode: string;
  roomId: number;
  roomNumber: string;
  typeName: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  guestCount: number;
  bookingStatus: BookingStatus;
  totalAmount: number;
}
export interface ReservationRequest {
  guestId: number;
  roomId: number;
  checkInDate: string;
  checkOutDate: string;
  guestCount: number;
}

// ---- housekeeping
export interface HousekeepingTask {
  taskId: number;
  roomId: number;
  roomNumber: string;
  roomStatus: RoomStatus;
  reservationId: number | null;
  reservationNumber: string | null;
  taskDate: string;
  taskType: TaskType;
  assignedTo: string | null;
  taskStatus: TaskStatus;
  remarks: string | null;
  overdue: boolean;
}
export interface TaskRequest {
  roomId: number;
  reservationId: number | null;
  taskDate: string;
  taskType: TaskType;
  assignedTo: string | null;
  taskStatus: TaskStatus | null;
  remarks: string | null;
}

// ---- dashboard
export interface CleaningRoom {
  roomId: number;
  roomNumber: string;
  floor: number;
  typeName: string;
  openTasks: number;
  assignedTo: string | null;
}
export interface BoardRoom {
  roomId: number;
  roomNumber: string;
  floor: number;
  typeName: string;
  roomStatus: RoomStatus;
  occupant: string | null;
  checkOutDate: string | null;
}
export interface Dashboard {
  today: string;
  totalRooms: number;
  occupiedRooms: number;
  readyRooms: number;
  cleaningRooms: number;
  outOfServiceRooms: number;
  occupancyPercent: number;
  pendingTasks: number;
  inProgressTasks: number;
  overdueTasks: number;
  arrivalsToday: Reservation[];
  departuresToday: Reservation[];
  delayedReservations: Reservation[];
  upcomingArrivals: Reservation[];
  roomsRequiringCleaning: CleaningRoom[];
  roomBoard: BoardRoom[];
}
