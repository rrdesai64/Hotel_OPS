package com.hotel.ops.controller;

import com.hotel.ops.dto.GuestRequest;
import com.hotel.ops.dto.GuestResponse;
import com.hotel.ops.service.GuestService;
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
@RequestMapping("/api/guests")
public class GuestController {

    private final GuestService service;

    public GuestController(GuestService service) {
        this.service = service;
    }

    /** Profile search: matches name, guest code, phone, email or identity reference. */
    @GetMapping
    public List<GuestResponse> list(@Size(max = 100, message = "Search text must be at most 100 characters") @RequestParam(name = "q", required = false) String q) {
        return service.search(q);
    }

    @GetMapping("/{id}")
    public GuestResponse get(@PathVariable("id") Long id) {
        return service.get(id);
    }

    @PostMapping
    public ResponseEntity<GuestResponse> create(@Valid @RequestBody GuestRequest request) {
        GuestResponse created = service.create(request);
        return ResponseEntity.created(URI.create("/api/guests/" + created.guestId())).body(created);
    }

    @PutMapping("/{id}")
    public GuestResponse update(@PathVariable("id") Long id, @Valid @RequestBody GuestRequest request) {
        return service.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") Long id) {
        service.delete(id);
    }
}
