import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
});

export const notificationService = {
    setupLocalNotifications: async () => {
        try {
            if (Platform.OS === 'android') {
                await Notifications.setNotificationChannelAsync('default', {
                    name: 'default',
                    importance: Notifications.AndroidImportance.MAX,
                    vibrationPattern: [0, 250, 250, 250],
                    lightColor: '#FF231F7C',
                });
            }

            if (Device.isDevice) {
                const { status: existingStatus } = await Notifications.getPermissionsAsync();
                let finalStatus = existingStatus;

                if (existingStatus !== 'granted') {
                    const { status } = await Notifications.requestPermissionsAsync();
                    finalStatus = status;
                }

                if (finalStatus !== 'granted') {
                    return false;
                }
                return true;
            } else {
                console.log('Must use physical device for Notifications');
                return false;
            }
        } catch (error) {
            console.log('Error setting up notifications (likely Expo Go limitation):', error);
            return false;
        }
    },

    scheduleNotification: async (title: string, body: string, date: Date, id?: string) => {
        try {
            // Cancel existing if ID is provided (to allow updates)
            if (id) {
                await Notifications.cancelScheduledNotificationAsync(id);
            }

            // Ensure date is in the future
            if (date.getTime() <= Date.now()) {
                console.log('Date is in the past, skipping notification');
                return;
            }

            await Notifications.scheduleNotificationAsync({
                content: {
                    title,
                    body,
                    sound: true,
                },
                trigger: {
                    type: Notifications.SchedulableTriggerInputTypes.DATE,
                    date: date, // Schedule for specific date
                },
                identifier: id, // Use transaction ID as identifier for easy cancellation
            });
            console.log(`Notification scheduled for ${date} with ID: ${id}`);
        } catch (error) {
            console.error('Error scheduling notification:', error);
        }
    },

    cancelNotification: async (id: string) => {
        try {
            await Notifications.cancelScheduledNotificationAsync(id);
            console.log(`Notification cancelled for ID: ${id}`);
        } catch (error) {
            console.error('Error cancelling notification:', error);
        }
    }
};
