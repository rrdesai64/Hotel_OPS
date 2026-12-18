package com.hotel.ops.service;

import com.hotel.ops.dto.GuestRequest;
import com.hotel.ops.dto.GuestResponse;
import com.hotel.ops.exception.ConflictException;
import com.hotel.ops.exception.NotFoundException;
import com.hotel.ops.model.Guest;
import com.hotel.ops.repository.GuestRepository;
import com.hotel.ops.repository.ReservationRepository;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class GuestService {

    private final GuestRepository guests;
    private final ReservationRepository reservations;
    private final CodeGenerator codes;

    public GuestService(GuestRepository guests, ReservationRepository reservations, CodeGenerator codes) {
        this.guests = guests;
        this.reservations = reservations;
        this.codes = codes;
    }

    @Transactional(readOnly = true)
    public List<GuestResponse> search(String q) {
        String needle = Text.norm(q);
        return guests.findAll(Sort.by("fullName")).stream()
                .filter(g -> needle.isEmpty()
                        || Text.contains(g.getFullName(), needle)
                        || Text.contains(g.getGuestCode(), needle)
                        || Text.contains(g.getPhone(), needle)
                        || Text.contains(g.getEmail(), needle)
                        || Text.contains(g.getIdentityReference(), needle))
                .map(GuestResponse::listItem)
                .toList();
    }

    @Transactional(readOnly = true)
    public GuestResponse get(Long id) {
        return GuestResponse.from(find(id));
    }

    public GuestResponse create(GuestRequest request) {
        String code = Text.blankToNull(request.guestCode());
        if (code == null) {
            code = codes.guestCode(guests::existsByGuestCodeIgnoreCase);
        } else if (guests.existsByGuestCodeIgnoreCase(code)) {
            throw new ConflictException("guestCode", "Guest code " + code + " is already used");
        }
        Guest guest = new Guest();
        guest.setGuestCode(code);
        apply(guest, request);
        return GuestResponse.from(guests.save(guest));
    }

    public GuestResponse update(Long id, GuestRequest request) {
        Guest guest = find(id);
        String code = Text.blankToNull(request.guestCode());
        if (code != null && !code.equalsIgnoreCase(guest.getGuestCode())) {
            if (guests.existsByGuestCodeIgnoreCaseAndGuestIdNot(code, id)) {
                throw new ConflictException("guestCode", "Guest code " + code + " is already used");
            }
            guest.setGuestCode(code);
        }
        apply(guest, request);
        return GuestResponse.from(guest);
    }

    public void delete(Long id) {
        Guest guest = find(id);
        long bookings = reservations.countByGuest_GuestId(id);
        if (bookings > 0) {
            throw new ConflictException(guest.getFullName() + " has " + bookings
                    + " reservation(s) on record and cannot be deleted");
        }
        guests.delete(guest);
    }

    private void apply(Guest guest, GuestRequest request) {
        guest.setFullName(request.fullName().trim());
        guest.setPhone(request.phone().trim());
        guest.setEmail(Text.blankToNull(request.email()));
        guest.setAddress(Text.blankToNull(request.address()));
        guest.setIdentityType(request.identityType());
        guest.setIdentityReference(request.identityReference().trim());
    }

    private Guest find(Long id) {
        return guests.findById(id).orElseThrow(() -> new NotFoundException("Guest " + id + " not found"));
    }
}
