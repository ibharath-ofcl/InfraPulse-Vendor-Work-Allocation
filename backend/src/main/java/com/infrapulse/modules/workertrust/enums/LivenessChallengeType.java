package com.infrapulse.modules.workertrust.enums;

public enum LivenessChallengeType {
    BLINK("Blink naturally while looking at the camera"),
    TURN_LEFT("Turn your head slightly left"),
    TURN_RIGHT("Turn your head slightly right"),
    LOOK_CENTER("Look steadily toward the camera");

    private final String instruction;

    LivenessChallengeType(String instruction) {
        this.instruction = instruction;
    }

    public String getInstruction() {
        return instruction;
    }
}
