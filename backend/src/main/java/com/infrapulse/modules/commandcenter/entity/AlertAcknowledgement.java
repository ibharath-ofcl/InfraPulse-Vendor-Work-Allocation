package com.infrapulse.modules.commandcenter.entity;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.commandcenter.enums.AlertActionType;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "alert_acknowledgements")
public class AlertAcknowledgement {

    @Id
    @Column(name = "id", length = 36, nullable = false)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "alert_id", nullable = false)
    private OperationalAlert alert;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "actor_id", nullable = false)
    private User actor;

    @Enumerated(EnumType.STRING)
    @Column(name = "action_type", length = 30, nullable = false)
    private AlertActionType actionType;

    @Column(name = "comment", columnDefinition = "TEXT")
    private String comment;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public AlertAcknowledgement() {
        this.id = UUID.randomUUID().toString();
        this.createdAt = Instant.now();
    }

    public AlertAcknowledgement(OperationalAlert alert, User actor, AlertActionType actionType, String comment) {
        this();
        this.alert = alert;
        this.actor = actor;
        this.actionType = actionType;
        this.comment = comment;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public OperationalAlert getAlert() { return alert; }
    public void setAlert(OperationalAlert alert) { this.alert = alert; }

    public User getActor() { return actor; }
    public void setActor(User actor) { this.actor = actor; }

    public AlertActionType getActionType() { return actionType; }
    public void setActionType(AlertActionType actionType) { this.actionType = actionType; }

    public String getComment() { return comment; }
    public void setComment(String comment) { this.comment = comment; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
