package com.hotel.ops.repository;

import com.hotel.ops.model.BookingStatus;
import com.hotel.ops.model.Reservation;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {

    String DETAIL_JOINS = "from Reservation r join fetch r.guest join fetch r.room rm join fetch rm.roomType ";

    @Query("select r " + DETAIL_JOINS + "order by r.checkInDate desc, r.reservationId desc")
    List<Reservation> findAllDetailed();

    @Query("select r " + DETAIL_JOINS + "where r.reservationId = :id")
    Optional<Reservation> findDetailedById(@Param("id") Long id);

    @Query("select r " + DETAIL_JOINS + "where r.bookingStatus in :statuses order by r.checkInDate, r.reservationId")
    List<Reservation> findDetailedByStatuses(@Param("statuses") Collection<BookingStatus> statuses);

    /**
     * Number of reservations of the given statuses that overlap [checkIn, checkOut) on this room.
     * Half-open intervals: a guest leaving on the day another arrives is not an overlap.
     * excludeId lets an edit ignore the reservation being edited (pass -1 for none).
     */
    @Query("select count(r) from Reservation r where r.room.roomId = :roomId and r.bookingStatus in :statuses "
         + "and r.checkInDate < :checkOut and r.checkOutDate > :checkIn and r.reservationId <> :excludeId")
    long countOverlapping(@Param("roomId") Long roomId,
                          @Param("statuses") Collection<BookingStatus> statuses,
                          @Param("checkIn") LocalDate checkIn,
                          @Param("checkOut") LocalDate checkOut,
                          @Param("excludeId") Long excludeId);

    /** Ids of every room that has an overlapping reservation of the given statuses. */
    @Query("select distinct r.room.roomId from Reservation r where r.bookingStatus in :statuses "
         + "and r.checkInDate < :checkOut and r.checkOutDate > :checkIn and r.reservationId <> :excludeId")
    List<Long> findBusyRoomIds(@Param("statuses") Collection<BookingStatus> statuses,
                               @Param("checkIn") LocalDate checkIn,
                               @Param("checkOut") LocalDate checkOut,
                               @Param("excludeId") Long excludeId);

    boolean existsByReservationNumber(String reservationNumber);

    long countByGuest_GuestId(Long guestId);

    long countByRoom_RoomId(Long roomId);

    boolean existsByRoom_RoomIdAndBookingStatusInAndCheckOutDateAfter(Long roomId,
                                                                      Collection<BookingStatus> statuses,
                                                                      LocalDate date);
}
