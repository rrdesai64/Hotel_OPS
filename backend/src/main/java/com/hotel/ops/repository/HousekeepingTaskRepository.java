package com.hotel.ops.repository;

import com.hotel.ops.model.HousekeepingTask;
import com.hotel.ops.model.TaskStatus;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface HousekeepingTaskRepository extends JpaRepository<HousekeepingTask, Long> {

    String DETAIL_JOINS = "from HousekeepingTask t join fetch t.room rm join fetch rm.roomType left join fetch t.reservation ";

    @Query("select t " + DETAIL_JOINS + "order by t.taskDate desc, t.taskId desc")
    List<HousekeepingTask> findAllDetailed();

    @Query("select t " + DETAIL_JOINS + "where t.taskId = :id")
    Optional<HousekeepingTask> findDetailedById(@Param("id") Long id);

    @Query("select t " + DETAIL_JOINS + "where t.taskStatus in :statuses order by t.taskDate, t.taskId")
    List<HousekeepingTask> findDetailedByStatuses(@Param("statuses") Collection<TaskStatus> statuses);

    long countByRoom_RoomId(Long roomId);

    /** Open tasks on a room other than excludeId (pass -1 for none). */
    @Query("select count(t) from HousekeepingTask t where t.room.roomId = :roomId "
         + "and t.taskStatus in :statuses and t.taskId <> :excludeId")
    long countOpenForRoom(@Param("roomId") Long roomId,
                          @Param("statuses") Collection<TaskStatus> statuses,
                          @Param("excludeId") Long excludeId);

    Optional<HousekeepingTask> findFirstByRoom_RoomIdAndTaskStatusInOrderByTaskIdDesc(Long roomId,
                                                                                      Collection<TaskStatus> statuses);
}
