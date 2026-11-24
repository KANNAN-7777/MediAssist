import mongoose from 'mongoose'

import appointmentModel from '../models/appointmentModel.js'
import doctorModel from '../models/doctorModel.js'
import queueModel from '../models/queueModel.js'
import userModel from '../models/userModel.js'


const connectDB = async () => {

  try {


    // Validate MongoDB environment configuration
    if (!process.env.MONGODB_URL) {

      throw new Error(
        'MONGODB_URL is missing in environment variables'
      )

    }


    // Database connection events
    mongoose.connection.on('connected', () => {

      console.log('Database Connected')

    })


    mongoose.connection.on('disconnected', () => {

      console.warn('Database Disconnected')

    })


    mongoose.connection.on('reconnected', () => {

      console.log('Database Reconnected')

    })


    mongoose.connection.on('error', error => {

      console.error(
        'MongoDB Connection Error:',
        error.name
      )

    })


    // Connect to existing MediAssist database
    await mongoose.connect(

      process.env.MONGODB_URL,

      {

        dbName: 'prescripto',

        serverSelectionTimeoutMS: 30000,

        connectTimeoutMS: 30000,

        maxPoolSize: 20,

        minPoolSize: 2,

        autoIndex: false

      }

    )


    // Verify MongoDB transaction support
    const databaseInfo =
      await mongoose.connection.db.admin().command({

        hello: 1

      })


    const supportsTransactions =

      Boolean(databaseInfo.setName) ||

      databaseInfo.msg === 'isdbgrid'


    if (!supportsTransactions) {

      throw new Error(
        'SmartQueue requires a MongoDB replica set or sharded cluster'
      )

    }


    console.log(
      'MongoDB Transaction Topology Verified'
    )


    // Initialize database indexes
    console.log(
      'Initializing MediAssist Database Indexes...'
    )


    await Promise.all([

      appointmentModel.createIndexes(),

      doctorModel.createIndexes(),

      queueModel.createIndexes(),

      userModel.createIndexes()

    ])


    console.log(
      'Appointment Indexes Ready'
    )

    console.log(
      'Doctor Indexes Ready'
    )

    console.log(
      'SmartQueue Indexes Ready'
    )

    console.log(
      'User Indexes Ready'
    )


    console.log(
      'MediAssist Database Ready'
    )


  } catch (error) {

    console.error(

      'DATABASE INITIALIZATION ERROR:',

      error.name,

      error.code || ''

    )


    // Stop startup if database initialization fails
    throw error

  }

}

export default connectDB