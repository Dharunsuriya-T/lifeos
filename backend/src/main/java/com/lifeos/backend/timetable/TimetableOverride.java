package com.lifeos.backend.timetable;

import com.lifeos.backend.common.BaseEntity;
import com.lifeos.backend.user.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "timetable_overrides", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"user_id", "override_date"})
})
@Getter
@Setter
@NoArgsConstructor
public class TimetableOverride extends BaseEntity {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "override_date", nullable = false)
    private LocalDate overrideDate;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "timetable_id")
    private Timetable timetable; // Overridden to use another template collection

    @Column(name = "custom_activities")
    private String customActivities; // JSON string of custom slots
}
