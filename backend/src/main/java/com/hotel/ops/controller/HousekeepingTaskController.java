package com.hotel.ops.controller;

import com.hotel.ops.dto.TaskRequest;
import com.hotel.ops.dto.TaskResponse;
import com.hotel.ops.model.TaskStatus;
import com.hotel.ops.service.HousekeepingService;
import jakarta.validation.Valid;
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
@RequestMapping("/api/housekeeping-tasks")
public class HousekeepingTaskController {

    private final HousekeepingService service;

    public HousekeepingTaskController(HousekeepingService service) {
        this.service = service;
    }

    @GetMapping
    public List<TaskResponse> list(
            @Size(max = 100, message = "Search text must be at most 100 characters") @RequestParam(name = "q", required = false) String q,
            @RequestParam(name = "status", required = false) TaskStatus status,
            @RequestParam(name = "roomId", required = false) Long roomId,
            @RequestParam(name = "reservationId", required = false) Long reservationId,
            @RequestParam(name = "date", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @Size(max = 80, message = "Assignee must be at most 80 characters") @RequestParam(name = "assignedTo", required = false) String assignedTo) {
        return service.search(q, status, roomId, reservationId, date, assignedTo);
    }

    @GetMapping("/{id}")
    public TaskResponse get(@PathVariable("id") Long id) {
        return service.get(id);
    }

    @PostMapping
    public ResponseEntity<TaskResponse> create(@Valid @RequestBody TaskRequest request) {
        TaskResponse created = service.create(request);
        return ResponseEntity.created(URI.create("/api/housekeeping-tasks/" + created.taskId())).body(created);
    }

    @PutMapping("/{id}")
    public TaskResponse update(@PathVariable("id") Long id, @Valid @RequestBody TaskRequest request) {
        return service.update(id, request);
    }

    @PostMapping("/{id}/start")
    public TaskResponse start(@PathVariable("id") Long id) {
        return service.start(id);
    }

    @PostMapping("/{id}/complete")
    public TaskResponse complete(@PathVariable("id") Long id) {
        return service.complete(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") Long id) {
        service.delete(id);
    }
}
