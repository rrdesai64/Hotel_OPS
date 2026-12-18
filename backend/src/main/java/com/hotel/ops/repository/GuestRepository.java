package com.hotel.ops.repository;

import com.hotel.ops.model.Guest;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GuestRepository extends JpaRepository<Guest, Long> {

    boolean existsByGuestCodeIgnoreCase(String guestCode);

    boolean existsByGuestCodeIgnoreCaseAndGuestIdNot(String guestCode, Long guestId);
}
