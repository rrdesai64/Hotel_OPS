package com.hotel.ops.repository;

import com.hotel.ops.model.Room;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RoomRepository extends JpaRepository<Room, Long> {

    boolean existsByRoomNumberIgnoreCase(String roomNumber);

    boolean existsByRoomNumberIgnoreCaseAndRoomIdNot(String roomNumber, Long roomId);

    long countByRoomType_RoomTypeId(Long roomTypeId);

    @Query("select r from Room r join fetch r.roomType order by r.roomNumber")
    List<Room> findAllWithType();

    @Query("select r from Room r join fetch r.roomType where r.roomId = :id")
    Optional<Room> findByIdWithType(@Param("id") Long id);

    /** Row lock: serialises bookings and check-ins for one room so two clerks cannot double-book it. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Room r where r.roomId = :id")
    Optional<Room> findByIdForUpdate(@Param("id") Long id);
}
