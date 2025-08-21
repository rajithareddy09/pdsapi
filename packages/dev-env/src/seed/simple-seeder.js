#!/usr/bin/env node

const { AtpAgent } = require('@atproto/api')

// Simple seeder that creates basic accounts and content
async function simpleSeed() {
  console.log('🌱 Starting simple database seeding...')

  const pdsUrl = process.env.SEED_PDS_URL || 'http://localhost:2583'
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@example.com'
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'admin_password'
  const adminHandle = process.env.SEED_ADMIN_HANDLE || 'admin.example'

  try {
    const agent = new AtpAgent({ service: pdsUrl })

    // Create admin account
    console.log('👤 Creating admin account...')
    const adminAccount = await agent.com.atproto.server.createAccount({
      email: adminEmail,
      handle: adminHandle,
      password: adminPassword,
      inviteCode: process.env.SEED_INVITE_CODE,
    })

    console.log(`✅ Admin account created: ${adminAccount.data.handle}`)

    // Create admin session
    const adminSession = await agent.com.atproto.server.createSession({
      identifier: adminEmail,
      password: adminPassword,
    })

    agent.session = adminSession.data

    // Create admin profile
    await agent.app.bsky.actor.profile.create(
      { repo: adminAccount.data.did },
      {
        displayName: 'System Administrator',
        description: 'Official system administrator account',
        createdAt: new Date().toISOString(),
      },
    )

    console.log('✅ Admin profile created')

    // Create sample users
    const sampleUsers = [
      {
        email: 'alice@example.com',
        handle: 'alice.example',
        password: 'alice_password',
        displayName: 'Alice',
        description: 'Hello, I\'m Alice! 👋',
      },
      {
        email: 'bob@example.com',
        handle: 'bob.example',
        password: 'bob_password',
        displayName: 'Bob',
        description: 'Tech enthusiast and coffee lover ☕',
      },
      {
        email: 'carol@example.com',
        handle: 'carol.example',
        password: 'carol_password',
        displayName: 'Carol',
        description: 'Artist and creative soul 🎨',
      },
      {
        email: 'dan@example.com',
        handle: 'dan.example',
        password: 'dan_password',
        displayName: 'Dan',
        description: 'Developer and open source contributor 💻',
      },
    ]

    console.log('👥 Creating sample users...')
    const userAccounts = []

    for (const user of sampleUsers) {
      try {
        const account = await agent.com.atproto.server.createAccount({
          email: user.email,
          handle: user.handle,
          password: user.password,
          inviteCode: process.env.SEED_INVITE_CODE,
        })

        // Create session for this user
        const session = await agent.com.atproto.server.createSession({
          identifier: user.email,
          password: user.password,
        })

        // Create profile
        await agent.app.bsky.actor.profile.create(
          { repo: account.data.did },
          {
            displayName: user.displayName,
            description: user.description,
            createdAt: new Date().toISOString(),
          },
        )

        userAccounts.push({ ...account.data, session: session.data })
        console.log(`✅ Created user: ${user.handle}`)
      } catch (error) {
        console.warn(`⚠️ Failed to create user ${user.handle}:`, error.message)
      }
    }

    // Create sample posts
    console.log('📝 Creating sample posts...')
    const samplePosts = [
      { author: 'alice.example', text: 'Welcome to our new atproto instance! 🎉' },
      { author: 'bob.example', text: 'Excited to be part of this community! The possibilities are endless with atproto.' },
      { author: 'carol.example', text: 'Just finished a beautiful painting. Art has a way of connecting us all. 🎨' },
      { author: 'dan.example', text: 'Working on some cool open source projects today. Love the collaborative nature of the developer community! 💻' },
      { author: 'admin.example', text: 'System is running smoothly! Welcome everyone to our atproto instance.' },
    ]

    for (const post of samplePosts) {
      try {
        const userAccount = userAccounts.find(u => u.handle === post.author) || adminAccount.data
        const userSession = userAccount.session || adminSession.data

        // Switch to user's session
        agent.session = userSession

        await agent.app.bsky.feed.post.create(
          { repo: userAccount.did },
          {
            text: post.text,
            createdAt: new Date().toISOString(),
          },
        )

        console.log(`✅ Created post for ${post.author}`)
      } catch (error) {
        console.warn(`⚠️ Failed to create post for ${post.author}:`, error.message)
      }
    }

    // Create some follows
    console.log('👥 Creating sample follows...')
    const follows = [
      { follower: 'alice.example', following: 'bob.example' },
      { follower: 'alice.example', following: 'carol.example' },
      { follower: 'bob.example', following: 'alice.example' },
      { follower: 'bob.example', following: 'dan.example' },
      { follower: 'admin.example', following: 'alice.example' },
      { follower: 'admin.example', following: 'bob.example' },
    ]

    for (const follow of follows) {
      try {
        const followerAccount = userAccounts.find(u => u.handle === follow.follower) || adminAccount.data
        const followingAccount = userAccounts.find(u => u.handle === follow.following) || adminAccount.data

        // Switch to follower's session
        agent.session = followerAccount.session || adminSession.data

        await agent.app.bsky.graph.follow.create(
          { repo: followerAccount.did },
          {
            subject: followingAccount.did,
            createdAt: new Date().toISOString(),
          },
        )

        console.log(`✅ ${follow.follower} followed ${follow.following}`)
      } catch (error) {
        console.warn(`⚠️ Failed to create follow ${follow.follower} -> ${follow.following}:`, error.message)
      }
    }

    console.log('\n🎉 Simple seeding completed successfully!')
    console.log('\n📋 Created accounts:')
    console.log(`   Admin: ${adminHandle} (${adminEmail})`)
    console.log(`   Password: ${adminPassword}`)

    console.log('\n👥 Sample users:')
    sampleUsers.forEach(user => {
      console.log(`   ${user.handle} (${user.email}) - ${user.password}`)
    })

    console.log('\n🔗 Service URLs:')
    console.log(`   PDS: ${pdsUrl}`)

  } catch (error) {
    console.error('\n❌ Error during seeding:', error)
    process.exit(1)
  }
}

// Run the seeder
simpleSeed()
