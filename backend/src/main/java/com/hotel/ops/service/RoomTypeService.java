package com.hotel.ops.service;

import com.hotel.ops.dto.RoomTypeRequest;
import com.hotel.ops.dto.RoomTypeResponse;
import com.hotel.ops.exception.ConflictException;
import com.hotel.ops.exception.NotFoundException;
import com.hotel.ops.model.RoomType;
import com.hotel.ops.repository.RoomRepository;
import com.hotel.ops.repository.RoomTypeRepository;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class RoomTypeService {

    private final RoomTypeRepository roomTypes;
    private final RoomRepository rooms;

    public RoomTypeService(RoomTypeRepository roomTypes, RoomRepository rooms) {
        this.roomTypes = roomTypes;
        this.rooms = rooms;
    }

    @Transactional(readOnly = true)
    public List<RoomTypeResponse> search(String q) {
        String needle = Text.norm(q);
        return roomTypes.findAll(Sort.by("typeName")).stream()
                .filter(t -> needle.isEmpty() || Text.contains(t.getTypeName(), needle)
                        || Text.contains(t.getDescription(), needle))
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public RoomTypeResponse get(Long id) {
        return toResponse(find(id));
    }

    public RoomTypeResponse create(RoomTypeRequest request) {
        String name = request.typeName().trim();
        if (roomTypes.existsByTypeNameIgnoreCase(name)) {
            throw new ConflictException("typeName", "A room type named '" + name + "' already exists");
        }
        RoomType type = new RoomType();
        apply(type, request, name);
        return toResponse(roomTypes.save(type));
    }

    public RoomTypeResponse update(Long id, RoomTypeRequest request) {
        RoomType type = find(id);
        String name = request.typeName().trim();
        if (roomTypes.existsByTypeNameIgnoreCaseAndRoomTypeIdNot(name, id)) {
            throw new ConflictException("typeName", "A room type named '" + name + "' already exists");
        }
        apply(type, request, name);
        return toResponse(type);
    }

    public void delete(Long id) {
        RoomType type = find(id);
        long used = rooms.countByRoomType_RoomTypeId(id);
        if (used > 0) {
            throw new ConflictException("Room type '" + type.getTypeName() + "' is used by " + used
                    + " room(s). Move or remove those rooms first");
        }
        roomTypes.delete(type);
    }

    private void apply(RoomType type, RoomTypeRequest request, String name) {
        type.setTypeName(name);
        type.setDescription(Text.blankToNull(request.description()));
        type.setBaseRate(request.baseRate());
        type.setMaxOccupancy(request.maxOccupancy());
    }

    private RoomType find(Long id) {
        return roomTypes.findById(id).orElseThrow(() -> new NotFoundException("Room type " + id + " not found"));
    }

    private RoomTypeResponse toResponse(RoomType type) {
        return RoomTypeResponse.from(type, rooms.countByRoomType_RoomTypeId(type.getRoomTypeId()));
    }
}
