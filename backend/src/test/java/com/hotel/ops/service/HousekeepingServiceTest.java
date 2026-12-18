package com.hotel.ops.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.hotel.ops.exception.ConflictException;
import com.hotel.ops.model.BookingStatus;
import com.hotel.ops.model.HousekeepingTask;
import com.hotel.ops.model.Reservation;
import com.hotel.ops.model.Room;
import com.hotel.ops.model.RoomStatus;
import com.hotel.ops.model.TaskStatus;
import com.hotel.ops.model.TaskType;
import com.hotel.ops.repository.HousekeepingTaskRepository;
import com.hotel.ops.repository.ReservationRepository;
import com.hotel.ops.repository.RoomRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class HousekeepingServiceTest {

    private final HousekeepingTaskRepository tasks = mock(HousekeepingTaskRepository.class);
    private final HousekeepingService service = new HousekeepingService(tasks, mock(RoomRepository.class),
            mock(ReservationRepository.class), Fixtures.CLOCK);

    private final Room room = Fixtures.room(1, Fixtures.type(1, "2500.00", 2), RoomStatus.CLEANING);

    @Test
    void completingLastOpenTaskMakesRoomReady() {
        HousekeepingTask task = Fixtures.task(7, room, TaskStatus.IN_PROGRESS);
        when(tasks.findDetailedById(7L)).thenReturn(Optional.of(task));
        when(tasks.countOpenForRoom(eq(1L), any(), eq(7L))).thenReturn(0L);
        service.complete(7L);
        assertThat(task.getTaskStatus()).isEqualTo(TaskStatus.COMPLETED);
        assertThat(room.getRoomStatus()).isEqualTo(RoomStatus.READY);
    }

    @Test
    void roomStaysCleaningWhileOtherTasksAreOpen() {
        HousekeepingTask task = Fixtures.task(7, room, TaskStatus.PENDING);
        when(tasks.findDetailedById(7L)).thenReturn(Optional.of(task));
        when(tasks.countOpenForRoom(eq(1L), any(), eq(7L))).thenReturn(1L);
        service.complete(7L);
        assertThat(room.getRoomStatus()).isEqualTo(RoomStatus.CLEANING);
    }

    @Test
    void completingNeverChangesAnOccupiedRoom() {
        room.setRoomStatus(RoomStatus.OCCUPIED);
        HousekeepingTask task = Fixtures.task(7, room, TaskStatus.PENDING);
        when(tasks.findDetailedById(7L)).thenReturn(Optional.of(task));
        service.complete(7L);
        assertThat(room.getRoomStatus()).isEqualTo(RoomStatus.OCCUPIED);
    }

    @Test
    void startingWorkOnReadyRoomMarksItCleaning() {
        room.setRoomStatus(RoomStatus.READY);
        HousekeepingTask task = Fixtures.task(7, room, TaskStatus.PENDING);
        when(tasks.findDetailedById(7L)).thenReturn(Optional.of(task));
        service.start(7L);
        assertThat(room.getRoomStatus()).isEqualTo(RoomStatus.CLEANING);
    }

    @Test
    void completedTaskCannotBeRestarted() {
        HousekeepingTask task = Fixtures.task(7, room, TaskStatus.COMPLETED);
        when(tasks.findDetailedById(7L)).thenReturn(Optional.of(task));
        assertThatThrownBy(() -> service.start(7L)).isInstanceOf(ConflictException.class);
    }

    @Test
    void checkoutCreatesPendingCheckoutCleaningTask() {
        Reservation r = Fixtures.reservation(3, Fixtures.guest(1), room, Fixtures.TODAY.minusDays(1), Fixtures.TODAY,
                BookingStatus.CHECKED_OUT);
        when(tasks.findFirstByRoom_RoomIdAndTaskStatusInOrderByTaskIdDesc(eq(1L), any())).thenReturn(Optional.empty());
        when(tasks.save(any(HousekeepingTask.class))).thenAnswer(inv -> inv.getArgument(0));
        HousekeepingTask created = service.createOrUpdateCheckoutTask(r);
        assertThat(created.getTaskType()).isEqualTo(TaskType.CHECKOUT_CLEANING);
        assertThat(created.getTaskStatus()).isEqualTo(TaskStatus.PENDING);
        assertThat(created.getReservation()).isSameAs(r);
        assertThat(created.getTaskDate()).isEqualTo(Fixtures.TODAY);
    }

    @Test
    void checkoutUpgradesAnExistingOpenTaskInsteadOfDuplicating() {
        HousekeepingTask existing = Fixtures.task(9, room, TaskStatus.PENDING);
        Reservation r = Fixtures.reservation(3, Fixtures.guest(1), room, Fixtures.TODAY.minusDays(1), Fixtures.TODAY,
                BookingStatus.CHECKED_OUT);
        when(tasks.findFirstByRoom_RoomIdAndTaskStatusInOrderByTaskIdDesc(eq(1L), any())).thenReturn(Optional.of(existing));
        when(tasks.save(any(HousekeepingTask.class))).thenAnswer(inv -> inv.getArgument(0));
        HousekeepingTask result = service.createOrUpdateCheckoutTask(r);
        assertThat(result).isSameAs(existing);
        assertThat(result.getTaskType()).isEqualTo(TaskType.CHECKOUT_CLEANING);
        assertThat(result.getReservation()).isSameAs(r);
    }
}
