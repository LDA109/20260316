var express = require('express');
var router = express.Router();
let { checkLogin } = require('../utils/authHandler.js')
let reservationController = require('../controllers/reservations');
const { default: mongoose } = require('mongoose');

// ===== POST routes (specific paths first) =====

// POST reserveACart - create reservation from entire cart
router.post('/reserveACart/', checkLogin, async function (req, res, next) {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    let userId = req.userId;
    let newReservation = await reservationController.CreateReservation(userId, session);
    
    await session.commitTransaction();
    res.send({
      message: "Cart reserved successfully",
      data: newReservation
    });
  } catch (err) {
    await session.abortTransaction();
    res.status(400).send({ message: err.message });
  } finally {
    await session.endSession();
  }
});

// POST reserveItems - create reservation from specific items
router.post('/reserveItems/', checkLogin, async function (req, res, next) {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    let userId = req.userId;
    let { items } = req.body;
    let newReservation = await reservationController.ReserveItems(userId, items, session);
    
    await session.commitTransaction();
    res.send({
      message: "Items reserved successfully",
      data: newReservation
    });
  } catch (err) {
    await session.abortTransaction();
    res.status(400).send({ message: err.message });
  } finally {
    await session.endSession();
  }
});

// POST create reservation from cart (default)
router.post('/', checkLogin, async function (req, res, next) {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    let userId = req.userId;
    let newReservation = await reservationController.CreateReservation(userId, session);
    
    await session.commitTransaction();
    res.send({
      message: "Reservation created successfully",
      data: newReservation
    });
  } catch (err) {
    await session.abortTransaction();
    res.status(400).send({ message: err.message });
  } finally {
    await session.endSession();
  }
});

// ===== POST /:id routes (param-based) =====

// POST cancel reservation
router.post('/:id/cancel', checkLogin, async function (req, res, next) {
  try {
    let userId = req.userId;
    let reservationId = req.params.id;
    
    // Verify reservation belongs to user
    let reservationModel = require('../schemas/reservations');
    let reservation = await reservationModel.findOne({ 
      _id: reservationId, 
      user: userId 
    });
    
    if (!reservation) {
      return res.status(404).send({ message: "Reservation not found or unauthorized" });
    }
    
    let cancelledReservation = await reservationController.CancelReservation(reservationId, null);
    
    res.send({
      message: "Reservation cancelled successfully",
      data: cancelledReservation
    });
  } catch (err) {
    res.status(400).send({ message: err.message });
  }
});

// POST cancelReserve/:id - alternative endpoint name
router.post('/cancelReserve/:id', checkLogin, async function (req, res, next) {
  try {
    let userId = req.userId;
    let reservationId = req.params.id;
    
    // Verify reservation belongs to user
    let reservationModel = require('../schemas/reservations');
    let reservation = await reservationModel.findOne({ 
      _id: reservationId, 
      user: userId 
    });
    
    if (!reservation) {
      return res.status(404).send({ message: "Reservation not found or unauthorized" });
    }
    
    let cancelledReservation = await reservationController.CancelReservation(reservationId, null);
    
    res.send({
      message: "Reservation cancelled successfully",
      data: cancelledReservation
    });
  } catch (err) {
    res.status(400).send({ message: err.message });
  }
});

// ===== GET routes =====

// GET all reservations of user
router.get('/', checkLogin, async function (req, res, next) {
  try {
    let userId = req.userId;
    let reservations = await reservationController.FindReservationsByUser(userId);
    res.send(reservations);
  } catch (err) {
    res.status(400).send({ message: err.message });
  }
});

// GET specific reservation of user
router.get('/:id', checkLogin, async function (req, res, next) {
  try {
    let userId = req.userId;
    let reservationId = req.params.id;
    let reservation = await reservationController.FindReservationById(reservationId, userId);
    
    if (!reservation) {
      return res.status(404).send({ message: "Reservation not found" });
    }
    
    res.send(reservation);
  } catch (err) {
    res.status(400).send({ message: err.message });
  }
});

module.exports = router;
