package com.lifeos.backend.timetable;

import com.lifeos.backend.common.BaseEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.UUID;

@Entity
@Table(name = "timetable_activities")
@Getter
@Setter
@NoArgsConstructor
public class TimetableActivity extends BaseEntity {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "timetable_id", nullable = false)
    private Timetable timetable;

    @Column(name = "day_of_week", nullable = false)
    private int dayOfWeek; // 1=Mon to 7=Sun

    @Column(nullable = false)
    private String title;

    @Column(name = "start_time", nullable = false)
    private String startTime; // HH:mm

    @Column(name = "end_time", nullable = false)
    private String endTime; // HH:mm

    private String location;

    private String notes;

    @Column(nullable = false)
    private String color;

    @Column(name = "repeat_settings")
    private String repeatSettings;

    @Column(name = "reminder_offset")
    private Integer reminderOffset;
}
