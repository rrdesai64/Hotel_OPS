package com.hotel.ops.controller;

import com.hotel.ops.dto.ReservationRequest;
import com.hotel.ops.dto.ReservationResponse;
import com.hotel.ops.model.BookingStatus;
import com.hotel.ops.service.ReservationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import java.net.URI;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reservations")
public class ReservationController {

    private final ReservationService service;

    public ReservationController(ReservationService service) {
        this.service = service;
    }

    @GetMapping
    public List<ReservationResponse> list(@Size(max = 100, message = "Search text must be at most 100 characters") @RequestParam(name = "q", required = false) String q,
                                          @RequestParam(name = "status", required = false) BookingStatus status,
                                          @RequestParam(name = "guestId", required = false) Long guestId,
                                          @RequestParam(name = "roomId", required = false) Long roomId) {
        return service.search(q, status, guestId, roomId);
    }

    @GetMapping("/{id}")
    public ReservationResponse get(@PathVariable("id") Long id) {
        return service.get(id);
    }

    @PostMapping
    public ResponseEntity<ReservationResponse> create(@Valid @RequestBody ReservationRequest request) {
        ReservationResponse created = service.create(request);
        return ResponseEntity.created(URI.create("/api/reservations/" + created.reservationId())).body(created);
    }

    @PutMapping("/{id}")
    public ReservationResponse update(@PathVariable("id") Long id, @Valid @RequestBody ReservationRequest request) {
        return service.update(id, request);
    }

    @PostMapping("/{id}/check-in")
    public ReservationResponse checkIn(@PathVariable("id") Long id) {
        return service.checkIn(id);
    }

    @PostMapping("/{id}/check-out")
    public ReservationResponse checkOut(@PathVariable("id") Long id) {
        return service.checkOut(id);
    }

    @PostMapping("/{id}/cancel")
    public ReservationResponse cancel(@PathVariable("id") Long id) {
        return service.cancel(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") Long id) {
        service.delete(id);
    }
}
