package com.hotel.ops.repository;

import com.hotel.ops.model.RoomType;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RoomTypeRepository extends JpaRepository<RoomType, Long> {

    boolean existsByTypeNameIgnoreCase(String typeName);

    boolean existsByTypeNameIgnoreCaseAndRoomTypeIdNot(String typeName, Long roomTypeId);
}
