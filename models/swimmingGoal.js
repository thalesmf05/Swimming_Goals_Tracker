const mongoose = require('mongoose');

const swimmingGoalSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    description: {
        type: String,
        required: true
    },
    startDate: {
        type: Date,
        required: true
    },
    endDate: {
        type: Date,
        required: true
    },
    targetFrequency: {
        type: Number,
        required: true,
        min: 1,
        validate: { // Make sure the targetFrequency is an integer
            validator: Number.isInteger,
            message: '{VALUE} is not an integer value'
        }
    },
    targetDistance: {
        type: Number,
        required: true,
        min: 1,
        validate: { 
            validator: Number.isInteger,
            message: '{VALUE} is not an integer value'
        }
    }, 
    status: {
        type: Boolean,
        required: true,
        default: true // true means the goal is active, false means the goal is completed or archived
    }
}, {
    timestamps: true // Automatically adds createdAt and updatedAt fields
});

const SwimmingGoal = mongoose.model('SwimmingGoal', swimmingGoalSchema);

module.exports = SwimmingGoal;