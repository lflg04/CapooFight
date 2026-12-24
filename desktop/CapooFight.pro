TEMPLATE = app
TARGET = CapooFight
QT += core gui widgets multimedia
INCLUDEPATH += $$PWD
DEFINES += QT_DEPRECATED_WARNINGS

greaterThan(QT_MAJOR_VERSION, 5) {
    CONFIG += c++17
} else {
    CONFIG += c++11
}

SOURCES += \
    attacktrace.cpp \
    bgmmusic.cpp \
    bossenemy.cpp \
    buffchoosing.cpp \
    chest.cpp \
    choosesave.cpp \
    configuresmanage.cpp \
    enemy.cpp \
    gameoverlosewidget.cpp \
    gameoverwinwidget.cpp \
    gamewidget.cpp \
    herocapoo.cpp \
    main.cpp \
    initialmenu.cpp \
    map.cpp \
    obstacle.cpp \
    roleselect.cpp \
    shopwidget.cpp \
    weapon.cpp

HEADERS += \
    attacktrace.h \
    bgmmusic.h \
    bossenemy.h \
    buffchoosing.h \
    chest.h \
    choosesave.h \
    configuresmanage.h \
    enemy.h \
    gameoverlosewidget.h \
    gameoverwinwidget.h \
    gamewidget.h \
    herocapoo.h \
    initialmenu.h \
    map.h \
    obstacle.h \
    roleselect.h \
    shopwidget.h \
    weapon.h

FORMS += \
    buffchoosing.ui \
    choosesave.ui \
    gameoverlosewidget.ui \
    gameoverwinwidget.ui \
    gamewidget.ui \
    initialmenu.ui \
    roleselect.ui \
    shopwidget.ui

RESOURCES += imgs.qrc
