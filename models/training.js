const mongoose = require('mongoose');

const trainingSchema = new mongoose.Schema({
    sessionDate: {
        type: Date,
        required: true
    },
    distance: {
        type: Number,
        required: true,
        min: 1,
        validate: { // Make sure the distance is an integer
            validator: Number.isInteger,
            message: '{VALUE} is not an integer value'
        }
    },
    durationMinutes: {
        type: Number,
        required: true,
        min: 1,
        validate: { // Make sure the duration is an integer
            validator: Number.isInteger,
            message: '{VALUE} is not an integer value'
        }
    }, 
    level: {
        type: String,
        required: true,
        enum: ['A0', 'A1', 'A2', 'A3'] // Restrict level to specific values
    }, 
    goal: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'SwimmingGoal',
        default: null // Default to null if no goal is associated
    }
}, {
    timestamps: true // Automatically adds createdAt and updatedAt fields
});

const Training = mongoose.model('Training', trainingSchema);

module.exports = Training;