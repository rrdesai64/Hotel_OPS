package com.hotel.ops.controller;

import com.hotel.ops.dto.RoomRequest;
import com.hotel.ops.dto.RoomResponse;
import com.hotel.ops.model.RoomStatus;
import com.hotel.ops.service.RoomService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.net.URI;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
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
@RequestMapping("/api/rooms")
public class RoomController {

    private final RoomService service;

    public RoomController(RoomService service) {
        this.service = service;
    }

    @GetMapping
    public List<RoomResponse> list(@Size(max = 100, message = "Search text must be at most 100 characters") @RequestParam(name = "q", required = false) String q,
                                   @RequestParam(name = "status", required = false) RoomStatus status,
                                   @RequestParam(name = "roomTypeId", required = false) Long roomTypeId,
                                   @RequestParam(name = "active", required = false) Boolean active) {
        return service.search(q, status, roomTypeId, active);
    }

    /** Rooms free for every night in [from, to): GET /api/rooms/availability?from=2026-12-20&to=2026-12-23 */
    @GetMapping("/availability")
    public List<RoomResponse> availability(
            @RequestParam("from") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam("to") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(name = "roomTypeId", required = false) Long roomTypeId,
            @Min(value = 1, message = "Guests must be between 1 and 10") @Max(value = 10, message = "Guests must be between 1 and 10") @RequestParam(name = "guests", required = false) Integer guests,
            @RequestParam(name = "excludeReservationId", required = false) Long excludeReservationId) {
        return service.availability(from, to, roomTypeId, guests, excludeReservationId);
    }

    @GetMapping("/{id}")
    public RoomResponse get(@PathVariable("id") Long id) {
        return service.get(id);
    }

    @PostMapping
    public ResponseEntity<RoomResponse> create(@Valid @RequestBody RoomRequest request) {
        RoomResponse created = service.create(request);
        return ResponseEntity.created(URI.create("/api/rooms/" + created.roomId())).body(created);
    }

    @PutMapping("/{id}")
    public RoomResponse update(@PathVariable("id") Long id, @Valid @RequestBody RoomRequest request) {
        return service.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") Long id) {
        service.delete(id);
    }
}
