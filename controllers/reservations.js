let reservationModel = require('../schemas/reservations');
let inventoryModel = require('../schemas/inventories');
let cartModel = require('../schemas/cart');
let productModel = require('../schemas/products');

module.exports = {
  CreateReservation: async function (userId, session) {
    // Get user's cart
    const cartFindOpt = session ? { session } : {};
    let cart = await cartModel.findOne({ user: userId }, {}, cartFindOpt);
    
    if (!cart || cart.items.length === 0) {
      throw new Error("Cart is empty");
    }

    // Calculate total amount and prepare items
    let totalAmount = 0;
    let items = [];
    
    for (let cartItem of cart.items) {
      const productFindOpt = session ? { session } : {};
      let product = await productModel.findById(cartItem.product, {}, productFindOpt);
      
      if (!product) {
        throw new Error(`Product ${cartItem.product} not found`);
      }

      let subtotal = product.price * cartItem.quantity;
      totalAmount += subtotal;
      
      items.push({
        product: cartItem.product,
        quantity: cartItem.quantity,
        price: product.price,
        subtotal: subtotal
      });

      // Reduce inventory stock
      const invFindOpt = session ? { session } : {};
      let inventory = await inventoryModel.findOne({ product: cartItem.product }, {}, invFindOpt);
      if (!inventory || inventory.stock < cartItem.quantity) {
        throw new Error(`Insufficient stock for product ${product.title}`);
      }
      inventory.stock -= cartItem.quantity;
      inventory.reserved += cartItem.quantity;
      await inventory.save(session ? { session } : {});
    }

    // Create reservation
    let newReservation = new reservationModel({
      user: userId,
      items: items,
      totalAmount: totalAmount,
      status: "actived",
      ExpiredAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours from now
    });

    let savedReservation = await newReservation.save(session ? { session } : {});

    // Clear cart
    cart.items = [];
    await cart.save(session ? { session } : {});

    return savedReservation;
  },

  CancelReservation: async function (reservationId, session) {
    const cancelFindOpt = session ? { session } : {};
    let reservation = await reservationModel.findById(reservationId, {}, cancelFindOpt);
    
    if (!reservation) {
      throw new Error("Reservation not found");
    }

    if (reservation.status === "cancelled") {
      throw new Error("Reservation already cancelled");
    }

    // Restore inventory stock
    for (let item of reservation.items) {
      const invFindOpt = session ? { session } : {};
      let inventory = await inventoryModel.findOne({ product: item.product }, {}, invFindOpt);
      if (inventory) {
        inventory.stock += item.quantity;
        inventory.reserved -= item.quantity;
        await inventory.save(session ? { session } : {});
      }
    }

    // Update reservation status
    reservation.status = "cancelled";
    await reservation.save(session ? { session } : {});

    return reservation;
  },

  FindReservationsByUser: async function (userId) {
    return await reservationModel.find({
      user: userId
    }).populate({
      path: 'items.product',
      select: 'title price slug'
    });
  },

  FindReservationById: async function (reservationId, userId) {
    return await reservationModel.findOne({
      _id: reservationId,
      user: userId
    }).populate({
      path: 'items.product',
      select: 'title price slug'
    });
  },

  ReserveItems: async function (userId, items, session) {
    if (!items || items.length === 0) {
      throw new Error("No items provided");
    }

    // Calculate total amount and prepare reservation items
    let totalAmount = 0;
    let reservationItems = [];

    for (let requestItem of items) {
      if (!requestItem.product || !requestItem.quantity) {
        throw new Error("Each item must have product and quantity");
      }

      const productFindOpt = session ? { session } : {};
      let product = await productModel.findById(requestItem.product, {}, productFindOpt);

      if (!product) {
        throw new Error(`Product ${requestItem.product} not found`);
      }

      let subtotal = product.price * requestItem.quantity;
      totalAmount += subtotal;

      reservationItems.push({
        product: requestItem.product,
        quantity: requestItem.quantity,
        price: product.price,
        subtotal: subtotal
      });

      // Reduce inventory stock
      const invFindOpt = session ? { session } : {};
      let inventory = await inventoryModel.findOne({ product: requestItem.product }, {}, invFindOpt);
      if (!inventory || inventory.stock < requestItem.quantity) {
        throw new Error(`Insufficient stock for product ${product.title}`);
      }
      inventory.stock -= requestItem.quantity;
      inventory.reserved += requestItem.quantity;
      await inventory.save(session ? { session } : {});
    }

    // Create reservation
    let newReservation = new reservationModel({
      user: userId,
      items: reservationItems,
      totalAmount: totalAmount,
      status: "actived",
      ExpiredAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
    });

    let savedReservation = await newReservation.save(session ? { session } : {});

    return savedReservation;
  }
};
