#ifndef BGMMUSIC_H
#define BGMMUSIC_H

#include <QString>
#include <QMediaPlayer>
#include <QPushButton>
#if QT_VERSION >= QT_VERSION_CHECK(6, 0, 0)
#include <QAudioOutput>
#endif

class BgmMusic
{
public:
    static void init(const QString &path);
    static void setMuted(bool muted);
    static bool isMuted();
    static void updateButtonText(QPushButton *btn);

private:
    static QMediaPlayer *player;
#if QT_VERSION >= QT_VERSION_CHECK(6, 0, 0)
    static QAudioOutput *audioOutput;
#endif
    static bool m_muted;
};

#endif
